import { describe, expect, it, beforeAll, afterAll } from "@jest/globals";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  brotliCompressSync,
  gunzipSync,
  brotliDecompressSync,
} from "node:zlib";
import { acceptedEncoding, MEDIA_PATH, MediaServer, parseRange } from "./media";

const VERSION = "20261207-031525-3a1e35f1b635";
const SVG = "<svg xmlns='http://www.w3.org/2000/svg'/>".repeat(20);
const BIN = Buffer.from(Array.from({ length: 100 }, (_, i) => i));

let dir: string;
let server: Server;
let base: string;

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

const get = (
  path: string,
  headers: Record<string, string> = {},
  method = "GET"
): Promise<Reply> =>
  new Promise((resolve, reject) => {
    const req = request(`${base}${path}`, { method, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () =>
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks),
        })
      );
    });
    req.on("error", reject);
    req.end();
  });

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "media-"));
  const folder = join(dir, "dice", VERSION);
  mkdirSync(join(folder, "art"), { recursive: true });
  writeFileSync(join(folder, "art", "felt.svg"), SVG);
  writeFileSync(join(folder, "art", "felt.svg.br"), brotliCompressSync(SVG));
  writeFileSync(join(folder, "clip.bin"), BIN);
  writeFileSync(join(folder, "secret.txt"), "not listed");
  const manifest = JSON.stringify({
    format: 1,
    game: "dice",
    version: VERSION,
    files: {
      "art/felt.svg": {
        length: SVG.length,
        type: "image/svg+xml",
        sha256: "x",
        encoding: "br",
        encodedLength: 1,
      },
      "clip.bin": { length: BIN.length, type: "video/mp4", sha256: "y" },
      "gone.png": { length: 5, type: "image/png", sha256: "z" },
    },
  });
  writeFileSync(join(folder, "manifest.json"), manifest);
  writeFileSync(join(folder, "manifest.json.br"), brotliCompressSync(manifest));
  const media = new MediaServer(dir);
  server = createServer((req, res) =>
    media.serve((req.url ?? "/").slice(MEDIA_PATH.length), req, res)
  );
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(dir, { recursive: true, force: true });
});

const at = (key: string) => `${MEDIA_PATH}/dice/${VERSION}/${key}`;

describe("the /media server", () => {
  it("serves the brotli copy to a browser that takes it, cached for good", async () => {
    const r = await get(at("art/felt.svg"), { "accept-encoding": "gzip, br" });
    expect(r.status).toBe(200);
    expect(r.headers["content-encoding"]).toBe("br");
    expect(r.headers["content-type"]).toBe("image/svg+xml");
    expect(r.headers["cache-control"]).toContain("immutable");
    expect(brotliDecompressSync(r.body).toString()).toBe(SVG);
  });

  it("gzips on the fly for a browser without brotli (plain HTTP on the LAN)", async () => {
    const r = await get(at("art/felt.svg"), { "accept-encoding": "gzip" });
    expect(r.headers["content-encoding"]).toBe("gzip");
    expect(r.headers["accept-ranges"]).toBeUndefined();
    expect(gunzipSync(r.body).toString()).toBe(SVG);
  });

  it("sends the file as it is with neither, and answers ranges on raw files", async () => {
    const plain = await get(at("art/felt.svg"));
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(plain.body.toString()).toBe(SVG);
    const part = await get(at("clip.bin"), { range: "bytes=10-19" });
    expect(part.status).toBe(206);
    expect(part.headers["content-range"]).toBe(`bytes 10-19/${BIN.length}`);
    expect([...part.body]).toEqual([...BIN.subarray(10, 20)]);
    expect((await get(at("clip.bin"), { range: "bytes=500-" })).status).toBe(
      416
    );
  });

  it("serves the manifest", async () => {
    const r = await get(at("manifest.json"));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body.toString()).game).toBe("dice");
  });

  it("serves only what the manifest lists, never a path from the URL", async () => {
    expect((await get(at("secret.txt"))).status).toBe(404);
    expect(
      (await get(at("../../dice/" + VERSION + "/secret.txt"))).status
    ).toBe(404);
    expect((await get(at("art/../secret.txt"))).status).toBe(404);
    expect(
      (
        await get(
          `${MEDIA_PATH}/dice/20990101-000000-000000000000/art/felt.svg`
        )
      ).status
    ).toBe(404);
    expect(
      (await get(`${MEDIA_PATH}/dice/not-a-version/art/felt.svg`)).status
    ).toBe(404);
    expect((await get(`${MEDIA_PATH}/../etc/passwd`)).status).toBe(404);
  });

  it("answers 404 for a listed file that isn't on disk, and keeps serving", async () => {
    expect((await get(at("gone.png"))).status).toBe(404);
    expect((await get(at("clip.bin"))).status).toBe(200);
  });

  it("doesn't serve a damaged manifest", async () => {
    const other = "20261207-000000-bbbbbbbbbbbb";
    mkdirSync(join(dir, "dice", other));
    writeFileSync(join(dir, "dice", other, "manifest.json"), "{ not json");
    expect(
      (await get(`${MEDIA_PATH}/dice/${other}/manifest.json`)).status
    ).toBe(404);
  });

  it("answers HEAD without a body and refuses other methods", async () => {
    const head = await get(at("clip.bin"), {}, "HEAD");
    expect(head.status).toBe(200);
    expect(head.headers["content-length"]).toBe(String(BIN.length));
    expect(head.body.length).toBe(0);
    expect((await get(at("clip.bin"), {}, "POST")).status).toBe(405);
  });
});

describe("parseRange", () => {
  it("reads one bytes range", () => {
    expect(parseRange(undefined, 100)).toBeNull();
    expect(parseRange("bytes=0-9", 100)).toEqual([0, 9]);
    expect(parseRange("bytes=90-", 100)).toEqual([90, 99]);
    expect(parseRange("bytes=-10", 100)).toEqual([90, 99]);
    expect(parseRange("bytes=0-500", 100)).toEqual([0, 99]);
    expect(parseRange("bytes=100-", 100)).toBe("bad");
    expect(parseRange("bytes=5-1", 100)).toBe("bad");
    expect(parseRange("bytes=0-1,4-5", 100)).toBeNull();
    expect(parseRange("items=0-1", 100)).toBeNull();
  });
});

describe("acceptedEncoding", () => {
  it("prefers brotli, then gzip, and honours q=0", () => {
    expect(acceptedEncoding("gzip, deflate, br")).toBe("br");
    expect(acceptedEncoding("gzip, br;q=0")).toBe("gzip");
    expect(acceptedEncoding("identity")).toBeNull();
    expect(acceptedEncoding(undefined)).toBeNull();
  });
});
