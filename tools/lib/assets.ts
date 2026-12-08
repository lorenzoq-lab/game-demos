// Building delivery assets (Node): finding each key's file in a game's asset
// folders, hashing, versioning, brotli, and writing a version's folder with
// its manifest. Used by assets-build.ts, assets-report.ts and the tests.
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import {
  ASSET_FORMAT,
  assetVersion,
  compressible,
  keyProblem,
  keysSource,
  MANIFEST,
  mediaType,
  VERSION_PATTERN,
  versionHash,
  versionSource,
  type AssetLock,
  type Manifest,
  type ManifestFile,
} from "../../packages/shared/src/assets";

/** Where a game's files are looked for, in order: processed, generated, hand-made. */
export const SOURCE_DIRS = ["build", "generated", "src"] as const;

export const sha256 = (data: string | Buffer): string =>
  createHash("sha256").update(data).digest("hex");

export async function fileSha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path))
    hash.update(chunk as Buffer);
  return hash.digest("hex");
}

export const keysHash = (keys: readonly string[]): string =>
  sha256(keysSource(keys)).slice(0, 12);

/** A size for people: 1536 → "1.5 KB". */
export const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;

export class AssetError extends Error {}

/** Each key's file under `assetsDir`/{build,generated,src}; every key must be in exactly one. */
export function locate(
  assetsDir: string,
  keys: readonly string[]
): Map<string, string> {
  const problems: string[] = [];
  const found = new Map<string, string>();
  for (const key of keys) {
    const issue = keyProblem(key);
    if (issue) {
      problems.push(issue);
      continue;
    }
    const hits = SOURCE_DIRS.map((d) => join(assetsDir, d, key)).filter((p) =>
      existsSync(p)
    );
    if (hits.length === 0)
      problems.push(
        `${key}: not in ${SOURCE_DIRS.map((d) => `${d}/`).join(", ")}`
      );
    else if (hits.length > 1)
      problems.push(`${key}: in more than one of ${SOURCE_DIRS.join(", ")}`);
    else found.set(key, hits[0]!);
  }
  if (problems.length > 0) {
    throw new AssetError(
      `${problems.length} asset key(s) can't be built:\n  ${problems.join("\n  ")}`
    );
  }
  return found;
}

export function readLock(path: string): AssetLock | null {
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as AssetLock)
    : null;
}

export function readManifest(dir: string): Manifest | null {
  const path = join(dir, MANIFEST);
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as Manifest)
    : null;
}

export interface BuildResult {
  version: string;
  manifest: Manifest;
  /** False when this version's folder was already complete. */
  written: boolean;
  lock: AssetLock;
}

export interface BuildOptions {
  game: string;
  keys: readonly string[];
  /** The game's assets folder (games/<slug>/assets). */
  assetsDir: string;
  /** Where versions go: dist/media/<slug>. */
  outDir: string;
  /** Versions built before (the pinned one): one with the same hash is kept. */
  known?: readonly string[];
  now?: Date;
}

/** Builds a game's keys into `outDir`/<version>/, or finds that version already built. */
export async function buildAssets(opts: BuildOptions): Promise<BuildResult> {
  const sources = locate(opts.assetsDir, opts.keys);
  const files = [];
  for (const [key, path] of sources) {
    files.push({
      key,
      path,
      length: statSync(path).size,
      sha256: await fileSha256(path),
    });
  }
  const hash = sha256(versionSource(files)).slice(0, 12);
  const built = existsSync(opts.outDir)
    ? readdirSync(opts.outDir).filter((v) => VERSION_PATTERN.test(v))
    : [];
  const version =
    [...(opts.known ?? []), ...built].find(
      (v) => VERSION_PATTERN.test(v) && versionHash(v) === hash
    ) ?? assetVersion(opts.now ?? new Date(), hash);
  const lock: AssetLock = {
    version,
    format: ASSET_FORMAT,
    keysHash: keysHash(opts.keys),
  };

  const dir = join(opts.outDir, version);
  const existing = readManifest(dir);
  if (existing && complete(dir, existing, files)) {
    return { version, manifest: existing, written: false, lock };
  }

  // Written beside the final folder and renamed, so a half-built version never
  // has a version's name.
  const tmp = `${dir}.partial`;
  rmSync(tmp, { recursive: true, force: true });
  const entries: Record<string, ManifestFile> = {};
  for (const f of [...files].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const type = mediaType(f.key);
    const bytes = readFileSync(f.path);
    const target = join(tmp, f.key);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    const entry: ManifestFile = { length: f.length, type, sha256: f.sha256 };
    if (compressible(type)) {
      const br = brotli(bytes);
      if (br.length < bytes.length) {
        writeFileSync(`${target}.br`, br);
        entry.encoding = "br";
        entry.encodedLength = br.length;
      }
    }
    entries[f.key] = entry;
  }
  const manifest: Manifest = {
    format: ASSET_FORMAT,
    game: opts.game,
    version,
    files: entries,
  };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(join(tmp, MANIFEST), text);
  writeFileSync(join(tmp, `${MANIFEST}.br`), brotli(Buffer.from(text)));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(opts.outDir, { recursive: true });
  renameSync(tmp, dir);
  return { version, manifest, written: true, lock };
}

/** Brotli at its best level (once, at build time). */
export const brotli = (bytes: Buffer): Buffer =>
  brotliCompressSync(bytes, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
    },
  });

function complete(
  dir: string,
  manifest: Manifest,
  files: readonly { key: string; sha256: string }[]
): boolean {
  return (
    Object.keys(manifest.files).length === files.length &&
    files.every(
      (f) =>
        manifest.files[f.key]?.sha256 === f.sha256 &&
        existsSync(join(dir, f.key))
    )
  );
}
