// Asset keys, versions, types and the manifest check.
import { describe, expect, it } from "vitest";
import {
  assetVersion,
  compressible,
  isMediaUrl,
  keyProblem,
  keysSource,
  manifestProblem,
  mediaType,
  VERSION_PATTERN,
  versionHash,
  versionSource,
} from "./assets";

describe("asset versions", () => {
  it("are the build time in UTC, then the hash", () => {
    const v = assetVersion(
      new Date("2026-12-07T03:04:05.678Z"),
      "0123456789ab"
    );
    expect(v).toBe("20261207-030405-0123456789ab");
    expect(VERSION_PATTERN.test(v)).toBe(true);
    expect(versionHash(v)).toBe("0123456789ab");
  });

  it("hash every key with its contents, in key order", () => {
    const a = versionSource([
      { key: "b.svg", sha256: "2" },
      { key: "a.svg", sha256: "1" },
    ]);
    expect(a).toBe(
      versionSource([
        { key: "a.svg", sha256: "1" },
        { key: "b.svg", sha256: "2" },
      ])
    );
    expect(a).not.toBe(
      versionSource([
        { key: "a.svg", sha256: "1" },
        { key: "b.svg", sha256: "3" },
      ])
    );
    expect(keysSource(["b", "a"])).toBe(keysSource(["a", "b"]));
  });
});

describe("asset keys", () => {
  it("are lowercase paths with a known extension", () => {
    expect(keyProblem("art/felt-default.svg")).toBeNull();
    expect(keyProblem("video/dealer_1.mp4")).toBeNull();
    for (const bad of [
      "Art/x.svg",
      "../x.svg",
      "a/../x.svg",
      "/x.svg",
      "x",
      "x.exe",
      "manifest.json",
      "a//b.svg",
    ]) {
      expect(keyProblem(bad)).not.toBeNull();
    }
  });

  it("have types, and only some are compressed", () => {
    expect(mediaType("a/b.MP4")).toBe("video/mp4");
    expect(compressible(mediaType("x.svg"))).toBe(true);
    expect(compressible(mediaType("x.json"))).toBe(true);
    expect(compressible(mediaType("x.mp4"))).toBe(false);
    expect(compressible(mediaType("x.webp"))).toBe(false);
  });
});

describe("manifestProblem", () => {
  const lock = {
    version: "20261207-030405-0123456789ab",
    format: 1,
    keysHash: "x",
  };
  const good = { format: 1, game: "dice", version: lock.version, files: {} };
  it("accepts the pinned version's manifest", () => {
    expect(manifestProblem(good, "dice", lock)).toBeNull();
  });
  it("refuses other formats, games and versions", () => {
    expect(manifestProblem({ ...good, format: 2 }, "dice", lock)).toMatch(
      /format 2/
    );
    expect(manifestProblem(good, "cards", lock)).toMatch(/for dice/);
    expect(
      manifestProblem(
        { ...good, version: "20261207-030405-aaaaaaaaaaaa" },
        "dice",
        lock
      )
    ).toMatch(/pinned/);
    expect(manifestProblem(null, "dice", lock)).not.toBeNull();
  });
});

describe("isMediaUrl", () => {
  it("takes an http(s) URL or a root path, with no trailing slash", () => {
    for (const ok of [
      "/media",
      "https://media.example.com",
      "http://192.168.1.5:3300/media",
    ]) {
      expect(isMediaUrl(ok)).toBe(true);
    }
    for (const bad of [
      "",
      "/",
      "/media/",
      "media",
      "//cdn.example.com",
      "ftp://x",
      "https://",
    ]) {
      expect(isMediaUrl(bad)).toBe(false);
    }
  });
});
