// Sprint Royale's staging-only metadata: its hub card and its two fixed
// tables, six machines each. Server-safe (no images); the card's thumbnail is
// in the catalog's cards.
import { defineGameMeta } from "@game-demos/shared/game";

export const sprintRoyaleMeta = defineGameMeta({
  slug: "sprint-royale",
  titleKey: "sprint-royale.meta.title",
  summaryKey: "sprint-royale.meta.summary",
  mode: "multi",
  listed: true,
  order: 20,
  tables: [{ id: "sprint-royale-1" }, { id: "sprint-royale-2" }],
});
