// sprint-royale's delivery assets: its keys, the version it is pinned to, and
// its sprites and sounds, loaded as a table opens.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { ART, SOUNDS } from "./files";
import { sprintRoyaleAssetKeys } from "./keys";

// The host asks for them all at once, in this order: the character sheets
// (most of the bytes) go last, behind the first screen and the sounds.
const art = Object.entries(ART);
const first = art
  .filter(([slot]) => !slot.startsWith("sheet-"))
  .map(([, key]) => key);
const sheets = art
  .filter(([slot]) => slot.startsWith("sheet-"))
  .map(([, key]) => key);

export const sprintRoyaleAssets: GameAssets = {
  keys: sprintRoyaleAssetKeys,
  lock,
  preload: [...first, ...Object.values(SOUNDS), ...sheets],
};
