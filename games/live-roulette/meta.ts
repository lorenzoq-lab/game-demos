// live-roulette's staging-only metadata: its hub card and its two fixed
// tables, the second in the burgundy skin. Server-safe (no images); the
// card's thumbnail is in the catalog's cards.
import { defineGameMeta } from "@game-demos/shared/game";

export const liveRouletteMeta = defineGameMeta({
  slug: "live-roulette",
  titleKey: "live-roulette.meta.title",
  summaryKey: "live-roulette.meta.summary",
  mode: "multi",
  listed: true,
  order: 10,
  tables: [
    { id: "live-roulette-1" },
    { id: "live-roulette-2", skin: "burgundy" },
  ],
});
