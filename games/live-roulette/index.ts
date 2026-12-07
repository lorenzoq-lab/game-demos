// The live-roulette plugin: what would move to VCW. European roulette with a
// filmed dealer, each player spinning at their own pace.
import type { TablePlugin } from "@casino/sdk";
import { GAME_ID } from "./rules/engine";
import { liveRouletteGame } from "./server/def";

export const liveRoulettePlugin: TablePlugin = {
  id: GAME_ID,
  kind: "table",
  def: liveRouletteGame,
};
