// The asset keys against what uses them: the skin's art and sounds, the
// files the panel reads by key, and every art slot the panel draws.
import { describe, expect, it } from "vitest";
import { keyProblem } from "@game-demos/shared/assets";
import { PRESENTATION_IDS } from "../rules/slots";
import { SYMBOL_IDS } from "../rules/symbols";
import { sprintRoyaleSkins } from "../skins/skins";
import { sheetSlot } from "../web/characters/atlas";
import { characterIds } from "../web/config";
import { atlasKeys, chatFonts } from "../web/files";
import {
  chatArt,
  informationArt,
  paytableArt,
  stateArtwork,
  symbolSlot,
  ui,
} from "../web/sprites";
import { AUDIO_IDS } from "../web/audio/adapter";
import { sprintRoyaleAssetKeys } from "./keys";

/** Every slot name in a sprite table: its sprites' slots and its plain names. */
function slotsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(slotsIn);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.slot === "string") return [record.slot];
    return Object.values(record).flatMap(slotsIn);
  }
  return [];
}

const drawn = new Set([
  ...slotsIn([ui, stateArtwork, informationArt, paytableArt, chatArt]),
  ...SYMBOL_IDS.map(symbolSlot),
  ...characterIds.map((id) => `character-${id}`),
  ...characterIds.flatMap((id) =>
    PRESENTATION_IDS.map((state) => sheetSlot(id, state))
  ),
]);

describe("sprint-royale asset keys", () => {
  const keys = new Set(sprintRoyaleAssetKeys);

  it("are valid keys, each once", () => {
    for (const key of sprintRoyaleAssetKeys) expect(keyProblem(key)).toBeNull();
    expect(keys.size).toBe(sprintRoyaleAssetKeys.length);
  });

  it("include every file a skin names and every file read by key", () => {
    const skins = [sprintRoyaleSkins.default, ...sprintRoyaleSkins.others];
    for (const skin of skins) {
      for (const key of Object.values(skin.art ?? {}))
        expect(keys).toContain(key);
      for (const key of Object.values(skin.sounds ?? {}))
        expect(keys).toContain(key);
    }
    for (const key of [...atlasKeys, ...chatFonts.map((font) => font.key)])
      expect(keys).toContain(key);
  });

  it("give the default skin a file for every slot the panel draws, and no other", () => {
    expect([...sprintRoyaleSkins.artSlots].sort()).toEqual([...drawn].sort());
  });

  it("give the default skin a file for every sound cue", () => {
    expect([...sprintRoyaleSkins.soundSlots].sort()).toEqual(
      [...AUDIO_IDS].sort()
    );
  });
});
