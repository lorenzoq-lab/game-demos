// Serves built assets at /media/<slug>/<version>/<key> from dist/media, so a
// local service needs no bucket (NEXT_PUBLIC_MEDIA_URL=/media); deployments
// use a CDN. Only the manifest and the keys it lists are served, never a path
// built from the URL. Brotli where the browser takes it (localhost); gzip,
// made on the fly, where it doesn't (plain HTTP on the LAN, as phones are
// tested); range requests for files stored as they are (video seeking), never
// for a compressed response. A version never changes, so it is cached for good.
// Adapted from VCW's services/game/src/media.ts.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { createGzip } from "node:zlib";
import {
  compressible,
  MANIFEST,
  VERSION_PATTERN,
  type Manifest,
  type ManifestFile,
} from "@game-demos/shared/assets";

export const MEDIA_PATH = "/media";
const SLUG = /^[a-z][a-z0-9-]*$/;
const IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * A single `bytes=` range of a file `size` long, [start, end] inclusive;
 * null for none, or a form this server ignores (several ranges: the whole file
 * is sent, which HTTP allows); "bad" if unsatisfiable.
 */
export function parseRange(
  header: string | undefined,
  size: number
): [number, number] | null | "bad" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number;
  let end: number;
  if (m[1] === "") {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  return start > end || start >= size ? "bad" : [start, end];
}

/** Which encoding the browser takes, from Accept-Encoding: br, else gzip, else none. */
export function acceptedEncoding(
  header: string | undefined
): "br" | "gzip" | null {
  const offered = (header ?? "")
    .split(",")
    .map((p) => p.trim().split(";"))
    .filter(([, q]) => !q || !/^q=0(\.0*)?$/.test(q.trim()))
    .map(([name]) => name?.trim().toLowerCase());
  if (offered.includes("br")) return "br";
  if (offered.includes("gzip")) return "gzip";
  return null;
}

export class MediaServer {
  private readonly manifests = new Map<string, Manifest | null>();

  constructor(private readonly dir: string) {}

  /**
   * Answers a request whose path is under MEDIA_PATH (with it removed). Never
   * throws: this process also holds the ledger and the tables.
   */
  serve(path: string, req: IncomingMessage, res: ServerResponse): void {
    try {
      this.answer(path, req, res);
    } catch {
      if (!res.headersSent) {
        res
          .writeHead(404, { "content-type": "text/plain; charset=utf-8" })
          .end("not found");
      } else {
        res.destroy();
      }
    }
  }

  private answer(
    path: string,
    req: IncomingMessage,
    res: ServerResponse
  ): void {
    const send = (status: number, text: string): void =>
      void res
        .writeHead(status, { "content-type": "text/plain; charset=utf-8" })
        .end(text);
    if (req.method !== "GET" && req.method !== "HEAD")
      return send(405, "GET or HEAD only");
    const [, slug, version, ...rest] = (path.split("?")[0] ?? "").split("/");
    const key = rest.join("/");
    if (
      !slug ||
      !SLUG.test(slug) ||
      !version ||
      !VERSION_PATTERN.test(version) ||
      !key
    ) {
      return send(404, "not found");
    }
    const manifest = this.manifest(slug, version);
    if (!manifest)
      return send(
        404,
        `${slug}/${version} is not built here: run npm run assets:build`
      );
    const folder = join(this.dir, slug, version);
    if (key === MANIFEST) {
      return this.send(
        folder,
        MANIFEST,
        { length: 0, type: "application/json", sha256: "", encoding: "br" },
        req,
        res
      );
    }
    const entry = Object.hasOwn(manifest.files, key)
      ? manifest.files[key]
      : undefined;
    if (!entry) return send(404, `${key} is not in ${slug}/${version}`);
    this.send(folder, key, entry, req, res);
  }

  /** A version's manifest, read once (versions never change); null if not built. */
  private manifest(slug: string, version: string): Manifest | null {
    const id = `${slug}/${version}`;
    if (!this.manifests.has(id)) {
      const path = join(this.dir, slug, version, MANIFEST);
      let manifest: Manifest | null = null;
      try {
        const parsed = JSON.parse(readFileSync(path, "utf8")) as Manifest;
        if (parsed.game === slug && parsed.version === version && parsed.files)
          manifest = parsed;
      } catch {
        // Not built, or damaged: not served.
      }
      if (manifest) this.manifests.set(id, manifest);
      else return null;
    }
    return this.manifests.get(id) ?? null;
  }

  private send(
    folder: string,
    key: string,
    entry: ManifestFile,
    req: IncomingMessage,
    res: ServerResponse
  ): void {
    const raw = join(folder, key);
    const headers: Record<string, string | number> = {
      "content-type": entry.type,
      "cache-control": IMMUTABLE,
      vary: "Accept-Encoding",
    };
    const accepted = acceptedEncoding(req.headers["accept-encoding"]);
    const head = req.method === "HEAD";
    const stream = (path: string, options?: { start: number; end: number }) =>
      createReadStream(path, options).on("error", () => res.destroy());

    if (
      accepted === "br" &&
      entry.encoding === "br" &&
      existsSync(`${raw}.br`)
    ) {
      headers["content-encoding"] = "br";
      headers["content-length"] = statSync(`${raw}.br`).size;
      res.writeHead(200, headers);
      if (head) return void res.end();
      return void stream(`${raw}.br`).pipe(res);
    }
    if (accepted === "gzip" && compressible(entry.type)) {
      headers["content-encoding"] = "gzip";
      res.writeHead(200, headers);
      if (head) return void res.end();
      return void stream(raw).pipe(createGzip()).pipe(res);
    }
    const size = statSync(raw).size;
    headers["accept-ranges"] = "bytes";
    const range = parseRange(req.headers.range, size);
    if (range === "bad")
      return void res
        .writeHead(416, { "content-range": `bytes */${size}` })
        .end();
    const [start, end] = range ?? [0, size - 1];
    if (range) headers["content-range"] = `bytes ${start}-${end}/${size}`;
    headers["content-length"] = end - start + 1;
    res.writeHead(range ? 206 : 200, headers);
    if (head) return void res.end();
    stream(raw, { start, end }).pipe(res);
  }
}
