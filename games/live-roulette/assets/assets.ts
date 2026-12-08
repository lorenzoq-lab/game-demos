// live-roulette's delivery assets: its keys, the version it is pinned to, and
// the music, loaded as a table opens.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { liveRouletteAssetKeys, MUSIC } from "./keys";

export const liveRouletteAssets: GameAssets = {
  keys: liveRouletteAssetKeys,
  lock,
  preload: MUSIC,
};
