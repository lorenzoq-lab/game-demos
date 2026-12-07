// @vitest-environment jsdom
// The browser's reader of a game's files: the pinned version only, misses
// counted, Cache Storage by SHA-256 where there is one, the network otherwise.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssetLock, Manifest } from "@game-demos/shared/assets";
import { GameMedia } from "./media";

const lock: AssetLock = {
  version: "20261207-031525-3a1e35f1b635",
  format: 1,
  keysHash: "2bde714173cc",
};
const FELT = "<svg/>";
const manifest: Manifest = {
  format: 1,
  game: "dice",
  version: lock.version,
  files: {
    "art/felt.svg": {
      length: FELT.length,
      type: "image/svg+xml",
      sha256: "aa",
    },
  },
};
const folder = `/media/dice/${lock.version}`;

function serve(files: Record<string, string>) {
  const fetchMock = vi.fn(async (url: string) =>
    Object.hasOwn(files, url)
      ? new Response(files[url])
      : new Response("not found", { status: 404 })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** A Cache Storage stand-in: one cache, kept in a map by URL. */
function fakeCaches() {
  const stored = new Map<string, ArrayBuffer>();
  const cache = {
    match: async (req: Request) => {
      const bytes = stored.get(req.url);
      return bytes ? new Response(bytes.slice(0)) : undefined;
    },
    put: async (req: Request, res: Response) => {
      stored.set(req.url, await res.arrayBuffer());
    },
    keys: async () => [...stored.keys()].map((url) => new Request(url)),
    delete: async (req: Request) => stored.delete(req.url),
  };
  vi.stubGlobal("caches", { open: async () => cache });
  return stored;
}

const text = (bytes: ArrayBuffer) => new TextDecoder().decode(bytes);

beforeEach(() => {
  window.__mediaMisses = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GameMedia", () => {
  it("reads a listed file from the network when there is no Cache Storage", async () => {
    const fetchMock = serve({
      [`${folder}/manifest.json`]: JSON.stringify(manifest),
      [`${folder}/art/felt.svg`]: FELT,
    });
    const media = new GameMedia("/media", "dice", lock);
    expect(text(await media.bytes("art/felt.svg"))).toBe(FELT);
    expect(text(await media.bytes("art/felt.svg"))).toBe(FELT);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps files in Cache Storage by SHA-256 and reads them from there next time", async () => {
    const stored = fakeCaches();
    const fetchMock = serve({
      [`${folder}/manifest.json`]: JSON.stringify(manifest),
      [`${folder}/art/felt.svg`]: FELT,
    });
    await new GameMedia("/media", "dice", lock).bytes("art/felt.svg");
    await vi.waitFor(() => expect(stored.size).toBe(1));
    expect([...stored.keys()][0]).toMatch(/\/_media\/aa$/);
    fetchMock.mockClear();
    const again = new GameMedia("/media", "dice", lock);
    expect(text(await again.bytes("art/felt.svg"))).toBe(FELT);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${folder}/manifest.json`,
    ]);
  });

  it("counts a key the manifest doesn't list as a miss", async () => {
    serve({ [`${folder}/manifest.json`]: JSON.stringify(manifest) });
    const media = new GameMedia("/media", "dice", lock);
    await expect(media.bytes("art/missing.svg")).rejects.toThrow(
      /not in dice's files/
    );
    await expect(media.streamUrl("clips/missing.mp4")).rejects.toThrow(
      /not in dice's files/
    );
    expect(window.__mediaMisses).toBe(2);
  });

  it("gives a plain URL to stream a listed file", async () => {
    serve({
      [`https://media.example.com/dice/${lock.version}/manifest.json`]:
        JSON.stringify(manifest),
    });
    const media = new GameMedia("https://media.example.com", "dice", lock);
    expect(await media.streamUrl("art/felt.svg")).toBe(
      `https://media.example.com/dice/${lock.version}/art/felt.svg`
    );
  });

  it("refuses a manifest of another version, and a version that isn't there", async () => {
    serve({
      [`${folder}/manifest.json`]: JSON.stringify({
        ...manifest,
        version: "20250101-000000-000000000000",
      }),
    });
    await expect(
      new GameMedia("/media", "dice", lock).manifest()
    ).rejects.toThrow(/not the pinned/);
    serve({});
    await expect(
      new GameMedia("/media", "dice", lock).manifest()
    ).rejects.toThrow(/answered 404/);
  });

  it("refuses a file of the wrong length", async () => {
    serve({
      [`${folder}/manifest.json`]: JSON.stringify(manifest),
      [`${folder}/art/felt.svg`]: `${FELT} and more`,
    });
    await expect(
      new GameMedia("/media", "dice", lock).bytes("art/felt.svg")
    ).rejects.toThrow(/not the manifest's/);
  });
});
