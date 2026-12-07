// The asset keys against the dealer manifest. The manifest is a generated
// source (in DVC, not git): this checks it where it has been pulled and is
// skipped on a clone without the drive.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { keyProblem } from "@game-demos/shared/assets";
import { DEALER_MANIFEST, liveRouletteAssetKeys, wheelKey } from "./keys";

const manifestFile = new URL(`./generated/${DEALER_MANIFEST}`, import.meta.url);

describe("live-roulette asset keys", () => {
  it("are valid keys, each once, with a close-up for every pocket", () => {
    for (const key of liveRouletteAssetKeys) expect(keyProblem(key)).toBeNull();
    expect(new Set(liveRouletteAssetKeys).size).toBe(
      liveRouletteAssetKeys.length
    );
    for (let n = 0; n <= 36; n++)
      expect(liveRouletteAssetKeys).toContain(wheelKey(n));
  });

  // Skipped on a clone without the drive: the manifest is a DVC source.
  it.skipIf(!existsSync(manifestFile))(
    "list every file the dealer manifest names, and no other dealer clip",
    () => {
      const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as {
        clips: { outputs?: { files: Record<string, { key: string }> } }[];
      };
      const named = manifest.clips.flatMap((clip) =>
        Object.values(clip.outputs?.files ?? {}).map((f) => f.key)
      );
      expect(named.length).toBeGreaterThan(0);
      const listed = liveRouletteAssetKeys.filter(
        (key) => key.startsWith("dealer/") && key !== DEALER_MANIFEST
      );
      expect([...listed].sort()).toEqual([...named].sort());
    }
  );
});
