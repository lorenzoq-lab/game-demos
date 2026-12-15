// The asset keys against what uses them: every piece of art and every song
// has a valid key, listed once; the game preloads the art it draws (the
// songs stream), and each tier's skin swaps
// only preloaded keys for listed ones, every one of its tier's pictures.
import { describe, expect, it } from "vitest";
import { keyProblem } from "@game-demos/shared/assets";
import { rockPaperScissorsSkins } from "../skins/skins";
import { rockPaperScissorsAssets } from "./assets";
import {
  ART,
  DEEP_WATERS,
  MUSIC,
  NIGHTMARES_HEXES,
  VISAYAN_PANTHEON,
  VISAYAN_TERRORS,
} from "./files";
import { rockPaperScissorsAssetKeys } from "./keys";

/** Each tier's pictures in the village's place, by its skin's id. */
const TIER_FILES: Readonly<Record<string, Partial<Record<string, string>>>> = {
  "deep-waters": DEEP_WATERS,
  "nightmares-hexes": NIGHTMARES_HEXES,
  "visayan-terrors": VISAYAN_TERRORS,
  "visayan-pantheon": VISAYAN_PANTHEON,
};

describe("rock-paper-scissors asset keys", () => {
  const keys = new Set(rockPaperScissorsAssetKeys);

  it("are valid keys, each once", () => {
    for (const key of rockPaperScissorsAssetKeys)
      expect(keyProblem(key)).toBeNull();
    expect(keys.size).toBe(rockPaperScissorsAssetKeys.length);
  });

  it("are exactly the art's files, the tiers' and the songs, the art preloaded", () => {
    const tiers = Object.values(TIER_FILES).flatMap((f) => Object.values(f));
    expect([...keys].sort()).toEqual(
      [
        ...new Set([...Object.values(ART), ...tiers, ...Object.values(MUSIC)]),
      ].sort()
    );
    expect([...rockPaperScissorsAssets.preload].sort()).toEqual(
      [...Object.values(ART)].sort()
    );
  });

  it("are what the skins swap, from a preloaded key to a listed one", () => {
    const skins = [
      rockPaperScissorsSkins.default,
      ...rockPaperScissorsSkins.others,
    ];
    for (const skin of skins)
      for (const [from, to] of Object.entries(skin.files ?? {})) {
        expect(rockPaperScissorsAssets.preload).toContain(from);
        expect(keys.has(to)).toBe(true);
      }
    for (const [id, files] of Object.entries(TIER_FILES)) {
      const skin = skins.find((s) => s.id === id);
      expect(Object.keys(skin?.files ?? {})).toHaveLength(
        Object.keys(files).length
      );
    }
  });
});
