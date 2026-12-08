// A game's files in the browser: its pinned version's manifest and files, read
// from the media URL in VCW's loose-file format (<url>/<slug>/<version>/<key>).
//
// - The pinned version only: the code was built against the version in the
//   game's assets.lock.json, so a manifest of another version, game or format
//   is refused and the problem shown.
// - Cached by content: each file read is kept in Cache Storage under its
//   SHA-256, one cache per game, so a later visit (even of a newer version)
//   reads unchanged files from there. Files the pinned manifest no longer has
//   are dropped. Without Cache Storage (a phone on plain HTTP, some private
//   windows) every visit reads the network.
// - A missing key is a bug, not a fallback: the version holds every key the
//   game lists. Each miss is logged and counted in window.__mediaMisses.
// Adapted from VCW's apps/legacy-web/lib/media.ts.
import {
  MANIFEST,
  manifestProblem,
  type AssetLock,
  type Manifest,
  type ManifestFile,
} from "@game-demos/shared/assets";

/** What a table's page hands the host for the game's files. */
export interface HostedMedia {
  /** NEXT_PUBLIC_MEDIA_URL. */
  base: string;
  slug: string;
  lock: AssetLock;
  /** The resolved skin's art slots and sound cues, as asset keys. */
  art: Readonly<Record<string, string>>;
  sounds: Readonly<Record<string, string>>;
  /** The keys to load when the table opens, and the skin's swaps (key -> key). */
  preload: readonly string[];
  files: Readonly<Record<string, string>>;
}

export class MediaError extends Error {}

declare global {
  interface Window {
    __mediaMisses?: number;
  }
}

const keyPath = (key: string): string =>
  key.split("/").map(encodeURIComponent).join("/");

export class GameMedia {
  private manifestLoad: Promise<Manifest> | null = null;
  private cacheOpen: Promise<Cache | null> | null = null;
  private readonly urls = new Map<string, Promise<string>>();

  constructor(
    readonly base: string,
    readonly slug: string,
    readonly lock: AssetLock
  ) {}

  get folder(): string {
    return `${this.base}/${this.slug}/${this.lock.version}`;
  }

  /** The pinned version's manifest, loaded once. */
  manifest(): Promise<Manifest> {
    this.manifestLoad ??= (async () => {
      const url = `${this.folder}/${MANIFEST}`;
      let res: Response;
      try {
        res = await fetch(url);
      } catch {
        throw new MediaError(`${url} could not be reached`);
      }
      if (!res.ok) {
        throw new MediaError(
          `${url} answered ${res.status}: version ${this.lock.version} of ${this.slug}'s files is not there`
        );
      }
      const manifest: unknown = await res.json().catch(() => null);
      const why = manifestProblem(manifest, this.slug, this.lock);
      if (why) throw new MediaError(`${url} can't be used: ${why}`);
      setTimeout(() => void this.prune(manifest as Manifest), 10_000);
      return manifest as Manifest;
    })();
    return this.manifestLoad;
  }

  /** The bytes of `key`, from Cache Storage or the network. */
  async bytes(key: string): Promise<ArrayBuffer> {
    const entry = await this.entry(key);
    const cached = await this.fromCache(entry);
    if (cached) return cached;
    const url = `${this.folder}/${keyPath(key)}`;
    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new MediaError(`${url} could not be reached`);
    }
    if (!res.ok) throw new MediaError(`${url} answered ${res.status}`);
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength !== entry.length) {
      throw new MediaError(
        `${url} is ${bytes.byteLength} bytes, not the manifest's ${entry.length}`
      );
    }
    this.toCache(entry, bytes);
    return bytes;
  }

  /** The network URL of `key`, for the browser to stream and seek (video, audio). */
  async streamUrl(key: string): Promise<string> {
    await this.entry(key);
    return `${this.folder}/${keyPath(key)}`;
  }

  /** An object URL for `key`'s bytes (from Cache Storage when kept), made once per page. */
  url(key: string): Promise<string> {
    let made = this.urls.get(key);
    if (!made) {
      made = (async () => {
        const [entry, bytes] = await Promise.all([
          this.entry(key),
          this.bytes(key),
        ]);
        return URL.createObjectURL(new Blob([bytes], { type: entry.type }));
      })();
      // A failed load is tried again next time.
      made.catch(() => this.urls.delete(key));
      this.urls.set(key, made);
    }
    return made;
  }

  private async entry(key: string): Promise<ManifestFile> {
    const files = (await this.manifest()).files;
    const entry = Object.hasOwn(files, key) ? files[key] : undefined;
    if (entry) return entry;
    window.__mediaMisses = (window.__mediaMisses ?? 0) + 1;
    console.error(
      `Media: ${key} is not in ${this.slug} ${this.lock.version}. The code asks for a file the game's keys.ts doesn't list.`
    );
    throw new MediaError(`${key} is not in ${this.slug}'s files`);
  }

  // ---- Cache Storage, by content --------------------------------------------

  private cache(): Promise<Cache | null> {
    this.cacheOpen ??=
      typeof caches === "undefined"
        ? Promise.resolve(null)
        : caches.open(`game-demos-media:${this.slug}`).catch(() => null);
    return this.cacheOpen;
  }

  private request(sha256: string): Request {
    return new Request(`${location.origin}/_media/${sha256}`);
  }

  private async fromCache(entry: ManifestFile): Promise<ArrayBuffer | null> {
    try {
      const hit = await (await this.cache())?.match(this.request(entry.sha256));
      const bytes = hit ? await hit.arrayBuffer() : null;
      return bytes && bytes.byteLength === entry.length ? bytes : null;
    } catch {
      return null;
    }
  }

  private toCache(entry: ManifestFile, bytes: ArrayBuffer): void {
    // A copy, as the caller may hand its buffer on (decodeAudioData takes it
    // over). Failing (quota) is harmless.
    const copy = bytes.slice(0);
    void this.cache()
      .then((c) =>
        c?.put(
          this.request(entry.sha256),
          new Response(copy, { headers: { "content-type": entry.type } })
        )
      )
      .catch(() => undefined);
  }

  /** Drops this game's cached files that the pinned manifest no longer has. */
  private async prune(manifest: Manifest): Promise<void> {
    try {
      const c = await this.cache();
      if (!c) return;
      const kept = new Set(Object.values(manifest.files).map((f) => f.sha256));
      for (const req of await c.keys()) {
        const sha = req.url.slice(req.url.lastIndexOf("/") + 1);
        if (!kept.has(sha)) await c.delete(req);
      }
    } catch {
      // Nothing to do: the cache only saves reads.
    }
  }
}

const readers = new Map<string, GameMedia>();

/** One reader per game and version for the page, so its files load once. */
export function gameMedia(media: HostedMedia): GameMedia {
  const id = `${media.base}/${media.slug}/${media.lock.version}`;
  let reader = readers.get(id);
  if (!reader) {
    reader = new GameMedia(media.base, media.slug, media.lock);
    readers.set(id, reader);
  }
  return reader;
}
