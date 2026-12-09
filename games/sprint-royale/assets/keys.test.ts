// The asset keys against what uses them: the sprites' and sounds' files
// (files.ts), the files the panel reads by key, and every sprite the panel
// draws.
import { describe, expect, it } from "vitest";
import { keyProblem } from "@game-demos/shared/assets";
import { PRESENTATION_IDS } from "../rules/slots";
import { SYMBOL_IDS } from "../rules/symbols";
import { sheetSlot } from "../web/characters/atlas";
import { characterIds } from "../web/config";
import { atlasKeys, chatFonts, effectKeys, payoutFonts } from "../web/files";
import {
  chatArt,
  informationArt,
  paytableArt,
  stateArtwork,
  symbolSlot,
  threeReelArt,
  ui,
} from "../web/sprites";
import { AUDIO_IDS } from "../web/audio/adapter";
import { ART, SOUNDS } from "./files";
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
  ...threeReelArt,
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

  it("include every sprite's and sound's file and every file read by key", () => {
    for (const key of [...Object.values(ART), ...Object.values(SOUNDS)])
      expect(keys).toContain(key);
    for (const key of [
      ...atlasKeys,
      ...chatFonts.map((font) => font.key),
      ...payoutFonts.map((font) => font.key),
      ...effectKeys,
    ])
      expect(keys).toContain(key);
  });

  it("give a file to every sprite the panel draws, and no other", () => {
    expect(Object.keys(ART).sort()).toEqual([...drawn].sort());
  });

  it("give a file to every sound cue, and no other", () => {
    expect(Object.keys(SOUNDS).sort()).toEqual([...AUDIO_IDS].sort());
  });
});
