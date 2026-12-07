// What assets:upload does, kept apart from S3 so it can be tested: the plan
// for one game's pinned version, and running it against a narrow store.
//
// - Every object it writes is under <prefix>/<slug>/<version>/: the bucket is
//   shared, so the prefix is required and checked for every key.
// - A file the bucket already has (same SHA-256) is left alone; one the
//   previous uploaded version has is copied inside the bucket; the rest are
//   uploaded, the brotli copy where there is one (Content-Encoding: br).
// - The manifest goes last, so a browser never finds a manifest whose files
//   aren't all there.
// - The store can only head, get, put, copy and list objects: nothing here can
//   create a bucket or change its policy or CORS.
import { brotliDecompressSync } from "node:zlib";
import {
  MANIFEST,
  VERSION_PATTERN,
  type Manifest,
} from "../../packages/shared/src/assets";

/** A version's files never change, so browsers and CDNs keep them for good. */
export const IMMUTABLE = "public, max-age=31536000, immutable";

export interface ObjectInfo {
  length: number;
  /** The SHA-256 of the file as it was built (before brotli), from the object's metadata. */
  sha256: string | null;
}

export interface PutOptions {
  contentType: string;
  contentEncoding?: "br";
  cacheControl: string;
  sha256: string;
}

/** The only things assets:upload may do to the bucket. */
export interface Store {
  head(key: string): Promise<ObjectInfo | null>;
  get(key: string): Promise<Buffer | null>;
  put(key: string, body: Buffer, options: PutOptions): Promise<void>;
  /** Copies an object with its headers and metadata. */
  copy(from: string, to: string): Promise<void>;
  /** The names of the folders directly under `folder` (which ends with /). */
  folders(folder: string): Promise<string[]>;
}

export type Step =
  | { kind: "keep"; key: string; target: string }
  | { kind: "copy"; key: string; target: string; from: string }
  | {
      kind: "put";
      key: string;
      target: string;
      body: "raw" | "br";
      options: PutOptions;
    };

export class UploadError extends Error {}

/** S3_PREFIX without slashes at either end; refuses an empty one. */
export function cleanPrefix(raw: string | undefined): string {
  const prefix = (raw ?? "").replace(/^\/+|\/+$/g, "");
  if (!prefix) {
    throw new UploadError(
      "Set S3_PREFIX in .env (see .env.example): the bucket is shared, so uploads go under a prefix."
    );
  }
  if (prefix.split("/").some((p) => p === "" || p === "." || p === "..")) {
    throw new UploadError(`S3_PREFIX ${prefix} is not a plain folder path`);
  }
  return prefix;
}

export const versionFolder = (
  prefix: string,
  slug: string,
  version: string
): string => `${prefix}/${slug}/${version}/`;

/** The object key for `key` in a version's folder, refusing anything that would leave it. */
export function objectKey(folder: string, key: string): string {
  if (key.split("/").some((p) => p === "" || p === "." || p === "..")) {
    throw new UploadError(`${key} is not a plain asset key`);
  }
  const target = `${folder}${key}`;
  if (!target.startsWith(folder))
    throw new UploadError(`${key} would leave ${folder}`);
  return target;
}

/** The newest version folder under <prefix>/<slug>/ other than `version`. */
export function previousVersion(
  folders: readonly string[],
  version: string,
  pattern: RegExp
): string | null {
  return (
    folders
      .filter((f) => f !== version && pattern.test(f) && f < version)
      .sort()
      .at(-1) ?? null
  );
}

/**
 * The steps for one version: one per file, then the manifest. `previous` is
 * the previous uploaded version's folder and manifest, if there is one.
 */
export async function plan(opts: {
  store: Pick<Store, "head">;
  folder: string;
  manifest: Manifest;
  manifestSha256: string;
  previous: { folder: string; manifest: Manifest } | null;
}): Promise<Step[]> {
  const { store, folder, manifest, previous } = opts;
  const steps: Step[] = [];
  const entries = [
    ...Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)),
    [
      MANIFEST,
      {
        length: 0,
        type: "application/json",
        sha256: opts.manifestSha256,
        encoding: "br" as const,
      },
    ] as const,
  ];
  for (const [key, entry] of entries) {
    const target = objectKey(folder, key);
    const there = await store.head(target);
    if (there?.sha256 === entry.sha256) {
      steps.push({ kind: "keep", key, target });
      continue;
    }
    const before = key === MANIFEST ? undefined : previous?.manifest.files[key];
    if (
      previous &&
      before &&
      before.sha256 === entry.sha256 &&
      before.encoding === entry.encoding
    ) {
      steps.push({
        kind: "copy",
        key,
        target,
        from: objectKey(previous.folder, key),
      });
      continue;
    }
    steps.push({
      kind: "put",
      key,
      target,
      body: entry.encoding === "br" ? "br" : "raw",
      options: {
        contentType: entry.type,
        ...(entry.encoding === "br" ? { contentEncoding: "br" as const } : {}),
        cacheControl: IMMUTABLE,
        sha256: entry.sha256,
      },
    });
  }
  const last = steps.at(-1);
  if (last?.key !== MANIFEST)
    throw new UploadError("the manifest must go last");
  return steps;
}

/** Runs the steps in order; `read` gives a file's bytes from dist/media (with .br for the brotli copy). */
export async function run(
  store: Pick<Store, "put" | "copy">,
  steps: readonly Step[],
  folder: string,
  read: (key: string, body: "raw" | "br") => Buffer,
  say: (line: string) => void
): Promise<{ kept: number; copied: number; put: number }> {
  const done = { kept: 0, copied: 0, put: 0 };
  for (const step of steps) {
    if (!step.target.startsWith(folder))
      throw new UploadError(`${step.target} is outside ${folder}`);
    if (step.kind === "keep") {
      done.kept++;
    } else if (step.kind === "copy") {
      await store.copy(step.from, step.target);
      done.copied++;
      say(`  ${step.key}: copied from ${step.from}`);
    } else {
      await store.put(step.target, read(step.key, step.body), step.options);
      done.put++;
      say(`  ${step.key}: uploaded${step.body === "br" ? " (brotli)" : ""}`);
    }
  }
  return done;
}

/** A manifest as the bucket gives it back: stored brotli-encoded, and S3's GetObject doesn't decode that. */
export function parseStoredManifest(body: Buffer): Manifest | null {
  for (const text of [
    () => body.toString("utf8"),
    () => brotliDecompressSync(body).toString("utf8"),
  ]) {
    try {
      const parsed = JSON.parse(text()) as Manifest;
      if (parsed && typeof parsed === "object" && parsed.files) return parsed;
    } catch {
      // Try the next reading.
    }
  }
  return null;
}

/** The previous uploaded version of a game, with its manifest, to copy unchanged files from. */
export async function previousRelease(
  store: Pick<Store, "folders" | "get">,
  gameFolder: string,
  version: string
): Promise<{ version: string; folder: string; manifest: Manifest } | null> {
  const before = previousVersion(
    await store.folders(gameFolder),
    version,
    VERSION_PATTERN
  );
  if (!before) return null;
  const folder = `${gameFolder}${before}/`;
  const body = await store.get(`${folder}${MANIFEST}`);
  const manifest = body ? parseStoredManifest(body) : null;
  return manifest ? { version: before, folder, manifest } : null;
}
