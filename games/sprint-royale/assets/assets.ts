// sprint-royale's delivery assets: its keys, the version it is pinned to, and
// its sprites and sounds, loaded as a table opens.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { ART, SOUNDS } from "./files";
import { sprintRoyaleAssetKeys } from "./keys";

export const sprintRoyaleAssets: GameAssets = {
  keys: sprintRoyaleAssetKeys,
  lock,
  preload: [...Object.values(ART), ...Object.values(SOUNDS)],
};
