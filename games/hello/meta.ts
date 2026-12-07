// hello's staging-only metadata: its hub card and its two fixed tables, the
// second in the night skin. Server-safe (no images); the card's thumbnail is
// in the catalog's cards.
import { defineGameMeta } from "@game-demos/shared/game";

export const helloMeta = defineGameMeta({
  slug: "hello",
  titleKey: "hello.meta.title",
  summaryKey: "hello.meta.summary",
  mode: "multi",
  listed: true,
  order: 100,
  tables: [{ id: "hello-1" }, { id: "hello-2", skin: "night" }],
});
