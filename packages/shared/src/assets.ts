// Delivery assets, pure (browser and Node): loose files in a per-game,
// per-version folder with a manifest, in VCW's delivery format.
//
//   <media URL>/<slug>/<version>/manifest.json   every key: length, type, SHA-256
//   <media URL>/<slug>/<version>/<key>
//
// The version is YYYYMMDD-HHMMSS-<12 hex>: when the files were first built
// (UTC), then a hash of every key and its contents, so building the same files
// again keeps it. A version's folder never changes. Each game pins one version
// in its assets.lock.json and refuses any other version or format.

export const ASSET_FORMAT = 1;

export const VERSION_PATTERN = /^\d{8}-\d{6}-[0-9a-f]{12}$/;

export const MANIFEST = "manifest.json";

/**
 * Whether a media URL (NEXT_PUBLIC_MEDIA_URL) is usable: an http(s) URL or a
 * path starting with one /, with no trailing slash.
 */
export const isMediaUrl = (v: string): boolean =>
  (/^\/[^/]/.test(v) || /^https?:\/\/[^/]/.test(v)) && !v.endsWith("/");
export const MEDIA_URL_RULE =
  "an http(s) URL or a path starting with /, with no trailing slash";

/** A game's pin: the version its code loads, and a hash of the keys it asks for. */
export interface AssetLock {
  version: string;
  format: number;
  keysHash: string;
}

export interface ManifestFile {
  /** Bytes of the file as built. */
  length: number;
  type: string;
  /** SHA-256 of the file as built, hex: the browser caches by it. */
  sha256: string;
  /** "br" when stored brotli-compressed (served with Content-Encoding: br). */
  encoding?: "br";
  /** Bytes as stored, when compressed. */
  encodedLength?: number;
}

export interface Manifest {
  format: number;
  game: string;
  version: string;
  files: Record<string, ManifestFile>;
}

/** A game's assets: the keys its code and skins ask for, and its pin. */
export interface GameAssets {
  keys: readonly string[];
  lock: AssetLock;
  /**
   * The keys loaded as soon as a table opens, so the panel draws and plays
   * them through `PanelAssets.file` without waiting (a skin may swap each for
   * another key). Other keys are read on demand.
   */
  preload?: readonly string[];
}

/** `YYYYMMDD-HHMMSS-<hash>`: when the files were built (UTC), then their hash. */
export function assetVersion(builtAt: Date, hash: string): string {
  const t = builtAt.toISOString();
  return `${t.slice(0, 10).replaceAll("-", "")}-${t.slice(11, 19).replaceAll(":", "")}-${hash}`;
}

/** A version's content hash: the part after its date and time. */
export const versionHash = (version: string): string =>
  version.slice(version.lastIndexOf("-") + 1);

/** What a version's hash is taken of: the format, and every key with its file's hash, in key order. */
export function versionSource(
  files: readonly { key: string; sha256: string }[]
): string {
  const sorted = [...files].sort((a, b) =>
    a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  );
  return JSON.stringify([ASSET_FORMAT, sorted.map((f) => [f.key, f.sha256])]);
}

/** What a pin's keysHash is taken of: the keys, sorted. */
export const keysSource = (keys: readonly string[]): string =>
  JSON.stringify([...keys].sort());

const TYPES: Readonly<Record<string, string>> = {
  svg: "image/svg+xml",
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  avif: "image/avif",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
  json: "application/json",
  glb: "model/gltf-binary",
  woff: "font/woff",
  woff2: "font/woff2",
  txt: "text/plain",
};

/** The MIME type for a key's extension; throws on one the pipeline doesn't know. */
export function mediaType(key: string): string {
  const type = TYPES[key.slice(key.lastIndexOf(".") + 1).toLowerCase()];
  if (!type) throw new Error(`${key}: no media type for this extension`);
  return type;
}

/**
 * Whether a type is worth brotli at build time. Already-compressed formats are
 * stored as they are, so video and audio can be range-read (seeking).
 */
export const compressible = (type: string): boolean =>
  type === "image/svg+xml" ||
  type === "application/json" ||
  type === "model/gltf-binary" ||
  type.startsWith("text/");

const KEY = /^(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*\.[a-z0-9]+$/;

/** Why `key` can't be an asset key, or null: lowercase path segments, an extension, no "..". */
export function keyProblem(key: string): string | null {
  if (key === MANIFEST) return `${key}: reserved for the manifest`;
  if (!KEY.test(key) || key.split("/").some((s) => s === "." || s === "..")) {
    return `${key}: asset keys are lowercase paths (a-z, 0-9, . _ -) with an extension`;
  }
  try {
    mediaType(key);
  } catch (err) {
    return (err as Error).message;
  }
  return null;
}

/** Why `manifest` can't be used for this game and pin, or null when it can. */
export function manifestProblem(
  manifest: unknown,
  game: string,
  lock: AssetLock
): string | null {
  const m = manifest as Partial<Manifest> | null;
  if (!m || typeof m !== "object") return "the manifest is not an object";
  if (m.format !== ASSET_FORMAT)
    return `format ${String(m.format)}, not ${ASSET_FORMAT}`;
  if (m.game !== game) return `it is for ${String(m.game)}, not ${game}`;
  if (m.version !== lock.version)
    return `version ${String(m.version)}, not the pinned ${lock.version}`;
  if (!m.files || typeof m.files !== "object") return "it lists no files";
  return null;
}
