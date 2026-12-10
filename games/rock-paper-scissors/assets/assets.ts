// rock-paper-scissors' delivery assets: its keys, the version it is pinned
// to, and the art, all loaded as a table opens (about 360 KB).
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { ART } from "./files";
import { rockPaperScissorsAssetKeys } from "./keys";

export const rockPaperScissorsAssets: GameAssets = {
  keys: rockPaperScissorsAssetKeys,
  lock,
  // the first screen first: the scene, the logo and the frames
  preload: Object.values(ART),
};
