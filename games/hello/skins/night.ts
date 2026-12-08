// hello's night skin: a dark violet look with neon accents and its own brand
// line, and its own felt. Names only what it changes; the rest comes from the
// default skin.
import { defineSkin } from "@game-demos/shared/skin";

export const nightSkin = defineSkin({
  id: "night",
  nameKey: "hello.skin.night",
  tokens: {
    bg: "#120b24",
    surface: "#1d1238",
    "surface-raised": "#2a1b4d",
    text: "#f1ecff",
    "text-muted": "#b9acd9",
    accent: "#3ee6d0",
    "accent-text": "#04201c",
    border: "#4a3580",
    "font-display": "var(--font-mono)",
    "radius-md": "0.25rem",
  },
  wording: { "hello.brand": "High or Low: After Dark" },
  files: { "art/felt-default.svg": "art/felt-night.svg" },
});
