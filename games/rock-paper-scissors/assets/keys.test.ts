// The asset keys against what uses them: every piece of art has a valid key,
// listed once, and the game preloads them all.
import { describe, expect, it } from "vitest";
import { keyProblem } from "@game-demos/shared/assets";
import { rockPaperScissorsAssets } from "./assets";
import { ART } from "./files";
import { rockPaperScissorsAssetKeys } from "./keys";

describe("rock-paper-scissors asset keys", () => {
  const keys = new Set(rockPaperScissorsAssetKeys);

  it("are valid keys, each once", () => {
    for (const key of rockPaperScissorsAssetKeys)
      expect(keyProblem(key)).toBeNull();
    expect(keys.size).toBe(rockPaperScissorsAssetKeys.length);
  });

  it("are exactly the art's files, all preloaded", () => {
    expect([...keys].sort()).toEqual([...Object.values(ART)].sort());
    expect([...rockPaperScissorsAssets.preload].sort()).toEqual(
      [...keys].sort()
    );
  });
});
