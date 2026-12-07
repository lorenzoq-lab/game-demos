// The Sprint Royale plugin: what would move to VCW. A sports-themed 5×3 video
// slot with Free Spins and the Sprint Finish pick bonus, each player at a
// machine of their own.
import type { TablePlugin } from "@casino/sdk";
import { GAME_ID } from "./rules/engine";
import { sprintRoyaleGame } from "./server/def";

export const sprintRoyalePlugin: TablePlugin = {
  id: GAME_ID,
  kind: "table",
  def: sprintRoyaleGame,
};
