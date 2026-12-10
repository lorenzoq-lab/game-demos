// rock-paper-scissors's staging-only metadata: its hub card and its fixed
// tables (rules/tables.ts): 1v1 tables at each stake, then tables against the
// AI. Server-safe (no images); the card's thumbnail is in the catalog's cards.
import { defineGameMeta } from "@game-demos/shared/game";
import { TABLES } from "./rules/tables";

export const rockPaperScissorsMeta = defineGameMeta({
  slug: "rock-paper-scissors",
  titleKey: "rock-paper-scissors.meta.title",
  summaryKey: "rock-paper-scissors.meta.summary",
  mode: "multi",
  listed: true,
  order: 100,
  tables: TABLES,
});
