// assets:upload's plan and run, against a store kept in memory: never S3.
import { describe, expect, it } from "vitest";
import type { Manifest } from "../../packages/shared/src/assets";
import {
  cleanPrefix,
  IMMUTABLE,
  objectKey,
  parseStoredManifest,
  plan,
  previousRelease,
  previousVersion,
  run,
  type ObjectInfo,
  type PutOptions,
  type Store,
  UploadError,
  versionFolder,
} from "./upload.ts";
import { VERSION_PATTERN } from "../../packages/shared/src/assets";

const V1 = "20261201-000000-aaaaaaaaaaaa";
const V2 = "20261207-031525-3a1e35f1b635";

const manifest = (version: string, felt: string): Manifest => ({
  format: 1,
  game: "dice",
  version,
  files: {
    "art/felt.svg": {
      length: 10,
      type: "image/svg+xml",
      sha256: felt,
      encoding: "br",
      encodedLength: 6,
    },
    "clip.mp4": { length: 100, type: "video/mp4", sha256: "clip" },
  },
});

/** A bucket in a map; records every call so tests can see what was done. */
function memoryStore(
  objects: Record<string, ObjectInfo & { body?: Buffer }> = {}
) {
  const calls: string[] = [];
  const store: Store = {
    head: async (key) => {
      calls.push(`head ${key}`);
      const o = objects[key];
      return o ? { length: o.length, sha256: o.sha256 } : null;
    },
    get: async (key) => {
      calls.push(`get ${key}`);
      return objects[key]?.body ?? null;
    },
    put: async (key, body: Buffer, options: PutOptions) => {
      calls.push(`put ${key} ${options.contentEncoding ?? "raw"}`);
      objects[key] = { length: body.length, sha256: options.sha256 };
    },
    copy: async (from, to) => {
      calls.push(`copy ${from} -> ${to}`);
      objects[to] = { ...objects[from]! };
    },
    folders: async () => [],
  };
  return { store, calls, objects };
}

const folder = versionFolder("games-demo", "dice", V2);

describe("cleanPrefix", () => {
  it("requires a plain, non-empty prefix", () => {
    expect(cleanPrefix("/games-demo/")).toBe("games-demo");
    expect(cleanPrefix("a/b")).toBe("a/b");
    expect(() => cleanPrefix(undefined)).toThrow(UploadError);
    expect(() => cleanPrefix("  ".trim())).toThrow(/S3_PREFIX/);
    expect(() => cleanPrefix("/")).toThrow(/S3_PREFIX/);
    expect(() => cleanPrefix("a/../b")).toThrow(/plain/);
  });
});

describe("objectKey", () => {
  it("keeps every key inside the version's folder", () => {
    expect(objectKey(folder, "art/felt.svg")).toBe(
      `games-demo/dice/${V2}/art/felt.svg`
    );
    for (const bad of ["../other/x", "art/../../x", "/abs", "a//b", "."]) {
      expect(() => objectKey(folder, bad)).toThrow(UploadError);
    }
  });
});

describe("previousVersion", () => {
  it("is the newest version before this one", () => {
    expect(previousVersion([V1, V2, "junk"], V2, VERSION_PATTERN)).toBe(V1);
    expect(previousVersion([V2], V2, VERSION_PATTERN)).toBeNull();
    expect(
      previousVersion(["20991231-000000-bbbbbbbbbbbb"], V2, VERSION_PATTERN)
    ).toBeNull();
  });
});

describe("plan and run", () => {
  it("uploads everything to an empty folder, brotli where built, the manifest last", async () => {
    const { store, calls } = memoryStore();
    const steps = await plan({
      store,
      folder,
      manifest: manifest(V2, "felt2"),
      manifestSha256: "m",
      previous: null,
    });
    expect(steps.map((s) => `${s.kind} ${s.key}`)).toEqual([
      "put art/felt.svg",
      "put clip.mp4",
      "put manifest.json",
    ]);
    const felt = steps[0]!;
    expect(felt.kind === "put" && felt.options).toEqual({
      contentType: "image/svg+xml",
      contentEncoding: "br",
      cacheControl: IMMUTABLE,
      sha256: "felt2",
    });
    const reads: string[] = [];
    const done = await run(
      store,
      steps,
      folder,
      (key, body) => (reads.push(`${key}:${body}`), Buffer.from("x")),
      () => {}
    );
    expect(done).toEqual({ kept: 0, copied: 0, put: 3 });
    expect(reads).toEqual([
      "art/felt.svg:br",
      "clip.mp4:raw",
      "manifest.json:br",
    ]);
    expect(calls.filter((c) => c.startsWith("put")).at(-1)).toBe(
      `put ${folder}manifest.json br`
    );
  });

  it("copies files the previous version has, and keeps what is already there", async () => {
    const prev = versionFolder("games-demo", "dice", V1);
    const { store, calls } = memoryStore({
      [`${prev}art/felt.svg`]: { length: 6, sha256: "felt1" },
      [`${prev}clip.mp4`]: { length: 100, sha256: "clip" },
      [`${folder}art/felt.svg`]: { length: 6, sha256: "felt2" },
    });
    const steps = await plan({
      store,
      folder,
      manifest: manifest(V2, "felt2"),
      manifestSha256: "m",
      previous: { folder: prev, manifest: manifest(V1, "felt1") },
    });
    expect(steps.map((s) => s.kind)).toEqual(["keep", "copy", "put"]);
    await run(
      store,
      steps,
      folder,
      () => Buffer.from("x"),
      () => {}
    );
    expect(calls).toContain(`copy ${prev}clip.mp4 -> ${folder}clip.mp4`);
    expect(calls.some((c) => c.startsWith(`put ${prev}`))).toBe(false);
  });

  it("does nothing to a version that is all there", async () => {
    const { store, calls } = memoryStore({
      [`${folder}art/felt.svg`]: { length: 6, sha256: "felt2" },
      [`${folder}clip.mp4`]: { length: 100, sha256: "clip" },
      [`${folder}manifest.json`]: { length: 50, sha256: "m" },
    });
    const steps = await plan({
      store,
      folder,
      manifest: manifest(V2, "felt2"),
      manifestSha256: "m",
      previous: null,
    });
    await run(
      store,
      steps,
      folder,
      () => Buffer.from("x"),
      () => {}
    );
    expect(calls.filter((c) => !c.startsWith("head"))).toEqual([]);
  });

  it("refuses a step outside the folder", async () => {
    const { store } = memoryStore();
    await expect(
      run(
        store,
        [{ kind: "copy", key: "x", target: "elsewhere/x", from: `${folder}x` }],
        folder,
        () => Buffer.from(""),
        () => {}
      )
    ).rejects.toThrow(UploadError);
  });
});

describe("the S3 store", () => {
  it("imports no command that changes a bucket", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(
      new URL("./s3-store.ts", import.meta.url),
      "utf8"
    );
    for (const banned of [
      "PutBucketPolicy",
      "PutBucketCors",
      "CreateBucket",
      "DeleteBucket",
      "DeleteObject",
      "PutBucketAcl",
      "PutObjectAcl",
    ]) {
      expect(source).not.toContain(banned);
    }
  });
});

describe("previousRelease", () => {
  it("reads the previous version's manifest as S3 gives it back, brotli-encoded", async () => {
    const { brotliCompressSync } = await import("node:zlib");
    const body = brotliCompressSync(JSON.stringify(manifest(V1, "felt1")));
    const store = {
      folders: async () => [V1, V2],
      get: async (key: string) =>
        key === `games-demo/dice/${V1}/manifest.json` ? body : null,
    };
    const previous = await previousRelease(store, "games-demo/dice/", V2);
    expect(previous?.version).toBe(V1);
    expect(previous?.folder).toBe(`games-demo/dice/${V1}/`);
    expect(previous?.manifest.files["art/felt.svg"]?.sha256).toBe("felt1");
  });

  it("is null with no earlier version or an unreadable manifest", async () => {
    expect(
      await previousRelease(
        { folders: async () => [V2], get: async () => null },
        "p/",
        V2
      )
    ).toBeNull();
    expect(parseStoredManifest(Buffer.from("not json"))).toBeNull();
  });
});
