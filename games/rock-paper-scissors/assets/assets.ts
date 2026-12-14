// rock-paper-scissors' delivery assets: its keys, the version it is pinned
// to, and the art, all loaded as a table opens (about 620 KB, 360 KB of it
// the background).
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { ART } from "./files";
import { rockPaperScissorsAssetKeys } from "./keys";

export const rockPaperScissorsAssets: GameAssets = {
  keys: rockPaperScissorsAssetKeys,
  lock,
  // all of it is on the first screen: the background, the cards and the
  // fighters; a skin's pictures (DEEP_WATERS) load in their place, by its swaps
  preload: Object.values(ART),
};
