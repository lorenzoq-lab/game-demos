// The rock-paper-scissors plugin: what would move to VCW. Best-of-hearts rock
// paper scissors, 1v1 at a stake or against the AI.
import type { TablePlugin } from "@casino/sdk";
import { GAME_ID } from "./rules/engine";
import { rockPaperScissorsGame } from "./server/def";

export const rockPaperScissorsPlugin: TablePlugin = {
  id: GAME_ID,
  kind: "table",
  def: rockPaperScissorsGame,
};
