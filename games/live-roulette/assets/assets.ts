// live-roulette's delivery assets: its keys and the version it is pinned to.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { liveRouletteAssetKeys } from "./keys";

export const liveRouletteAssets: GameAssets = {
  keys: liveRouletteAssetKeys,
  lock,
};
