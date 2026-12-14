// Each roster tier's glow: the colours of what burns in its look (the
// embers, the Place Bet's molten onyx), one list for all the skins. A tier's
// skin sets them as its own ember and molten slots, and the default skin also
// sets every tier's as `<tier>-<slot>`, so Roster Select can light its Lock
// Selection button in the selected tier's glow at any table.
import type { Tier } from "../rules/tables";

export const GLOW_SLOTS = [
  "ember",
  "ember-hot",
  "ember-deep",
  "molten",
  "molten-deep",
] as const;

export type GlowSlot = (typeof GLOW_SLOTS)[number];

export const GLOWS: Readonly<Record<Tier, Readonly<Record<GlowSlot, string>>>> =
  {
    // the village's embers and amber onyx
    forest: {
      ember: "#ff7a22",
      "ember-hot": "#ffd38a",
      "ember-deep": "#7a2405",
      molten: "#d9822e",
      "molten-deep": "#5f2203",
    },
    // the sea's cyan
    water: {
      ember: "#2fd3e4",
      "ember-hot": "#b6faff",
      "ember-deep": "#05485a",
      molten: "#2aa6b6",
      "molten-deep": "#06394a",
    },
    // the jungle's emerald
    visayan: {
      ember: "#2fe07a",
      "ember-hot": "#c2ffd6",
      "ember-deep": "#0a5428",
      molten: "#27b05f",
      "molten-deep": "#07401d",
    },
    // the storm's violet
    pantheon: {
      ember: "#a46bff",
      "ember-hot": "#e2d0ff",
      "ember-deep": "#3a1678",
      molten: "#8550e0",
      "molten-deep": "#2a0f5c",
    },
    // the blood moon's crimson
    hex: {
      ember: "#ff3d5e",
      "ember-hot": "#ffb6c2",
      "ember-deep": "#68091f",
      molten: "#d2304e",
      "molten-deep": "#4c0616",
    },
  };

/** Every tier's glow as colour slots named `<tier>-<slot>`. */
export const tierGlowSlots = (): Record<string, string> =>
  Object.fromEntries(
    (Object.keys(GLOWS) as Tier[]).flatMap((tier) =>
      GLOW_SLOTS.map((slot) => [`${tier}-${slot}`, GLOWS[tier][slot]])
    )
  );
