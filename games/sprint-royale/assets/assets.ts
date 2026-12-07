// sprint-royale's delivery assets: its keys and the version it is pinned to.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { sprintRoyaleAssetKeys } from "./keys";

export const sprintRoyaleAssets: GameAssets = {
  keys: sprintRoyaleAssetKeys,
  lock,
};
