// hello's delivery assets: its keys and the version it is pinned to.
import type { GameAssets } from "@game-demos/shared/assets";
import lock from "../assets.lock.json";
import { helloAssetKeys } from "./keys";

export const helloAssets: GameAssets = { keys: helloAssetKeys, lock };
