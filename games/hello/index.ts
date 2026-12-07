// The hello plugin: what would move to VCW. A small table game that proves the
// framework end to end (tables, chips, polling, panels, skins).
import type { TablePlugin } from "@casino/sdk";
import { GAME_ID } from "./rules/engine";
import { helloGame } from "./server/def";

export const helloPlugin: TablePlugin = {
  id: GAME_ID,
  kind: "table",
  def: helloGame,
};
