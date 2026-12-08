// hello's delivery assets: its keys, the version it is pinned to, and the
// felt, loaded as a table opens.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { FELT, helloAssetKeys } from "./keys";

export const helloAssets: GameAssets = {
  keys: helloAssetKeys,
  lock,
  preload: [FELT],
};
