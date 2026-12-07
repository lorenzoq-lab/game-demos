// A small made-up game for the shared rules' tests (not a real game).
import type { GameDef, TablePlugin } from "@casino/sdk";
import type { GameEntry, GameMeta } from "./game";
import type { GameSkins } from "./skin";

const def = {} as GameDef<unknown, unknown>;

export function fakeGame(
  slug: string,
  meta: Partial<GameMeta> = {},
  skins: Partial<GameSkins> = {}
): GameEntry {
  const plugin: TablePlugin = { id: slug, kind: "table", def };
  return {
    plugin,
    meta: {
      slug,
      titleKey: `${slug}.title`,
      summaryKey: `${slug}.summary`,
      mode: "single",
      listed: true,
      order: 10,
      tables: [{ id: `${slug}-1` }],
      ...meta,
    },
    skins: {
      default: {
        id: "default",
        nameKey: `${slug}.skin.default`,
        tokens: {
          bg: "#101010",
          surface: "#202020",
          "surface-raised": "#303030",
          text: "#ffffff",
          "text-muted": "#cccccc",
          accent: "#ffcc00",
          "accent-text": "#000000",
          border: "#444444",
          danger: "#ff6666",
          success: "#66ff66",
        },
      },
      others: [
        {
          id: "alt",
          nameKey: `${slug}.skin.alt`,
          tokens: { accent: "#00ccff" },
        },
      ],
      artSlots: [],
      soundSlots: [],
      colorSlots: [],
      ...skins,
    },
    dictionary: {
      [`${slug}.title`]: slug.toUpperCase(),
      [`${slug}.summary`]: "A game",
      [`${slug}.brand`]: "Brand",
      [`${slug}.skin.default`]: "Default",
      [`${slug}.skin.alt`]: "Alt",
    },
  };
}
