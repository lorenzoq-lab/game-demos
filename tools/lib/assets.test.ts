// Building assets: versions kept or made, missing and ambiguous keys, brotli.
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AssetError, buildAssets, keysHash, locate } from "./assets";

let dir: string;
const put = (path: string, text: string): void => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
};
const opts = (keys: string[], now = new Date("2026-12-07T00:00:00Z")) => ({
  game: "dice",
  keys,
  assetsDir: join(dir, "assets"),
  outDir: join(dir, "out"),
  now,
});

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "assets-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("buildAssets", () => {
  it("writes the files and a manifest, brotli for text types", async () => {
    put("assets/src/art/a.svg", `<svg>${"x".repeat(500)}</svg>`);
    put("assets/build/video/v.mp4", "not really a video");
    const r = await buildAssets(opts(["art/a.svg", "video/v.mp4"]));
    expect(r.version).toMatch(/^20261207-000000-[0-9a-f]{12}$/);
    expect(r.lock).toEqual({
      version: r.version,
      format: 1,
      keysHash: keysHash(["art/a.svg", "video/v.mp4"]),
    });
    const out = join(dir, "out", r.version);
    const svg = r.manifest.files["art/a.svg"]!;
    expect(svg).toMatchObject({ type: "image/svg+xml", encoding: "br" });
    expect(
      brotliDecompressSync(readFileSync(join(out, "art/a.svg.br"))).toString()
    ).toContain("<svg>");
    expect(r.manifest.files["video/v.mp4"]).not.toHaveProperty("encoding");
    expect(
      JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"))
    ).toEqual(r.manifest);
  });

  it("keeps the version for the same files, and makes a new one when a file changes", async () => {
    put("assets/src/a.svg", "<svg/>");
    const first = await buildAssets(opts(["a.svg"]));
    const again = await buildAssets(
      opts(["a.svg"], new Date("2027-01-01T00:00:00Z"))
    );
    expect(again).toMatchObject({ version: first.version, written: false });
    put("assets/src/a.svg", "<svg></svg>");
    const changed = await buildAssets(
      opts(["a.svg"], new Date("2027-01-01T00:00:00Z"))
    );
    expect(changed.version).not.toBe(first.version);
    expect(changed.version.startsWith("20270101-")).toBe(true);
  });

  it("keeps a known version's date on another checkout", async () => {
    put("assets/src/a.svg", "<svg/>");
    const first = await buildAssets(opts(["a.svg"]));
    rmSync(join(dir, "out"), { recursive: true });
    const elsewhere = await buildAssets({
      ...opts(["a.svg"], new Date("2030-01-01")),
      known: [first.version],
    });
    expect(elsewhere.version).toBe(first.version);
  });
});

describe("locate", () => {
  it("refuses missing, ambiguous and malformed keys, all at once", () => {
    put("assets/src/a.svg", "1");
    put("assets/src/b.svg", "1");
    put("assets/build/b.svg", "2");
    expect(() =>
      locate(join(dir, "assets"), ["a.svg", "b.svg", "c.svg", "../x.svg"])
    ).toThrow(AssetError);
    try {
      locate(join(dir, "assets"), ["a.svg", "b.svg", "c.svg", "../x.svg"]);
    } catch (err) {
      const text = (err as Error).message;
      expect(text).toMatch(/3 asset key/);
      expect(text).toMatch(/b.svg: in more than one/);
      expect(text).toMatch(/c.svg: not in/);
      expect(text).toMatch(/\.\.\/x.svg: asset keys are/);
    }
  });
});
