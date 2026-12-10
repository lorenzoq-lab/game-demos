// rock-paper-scissors's night skin: a dark violet look with neon accents and
// its own brand line. Names only what it changes; the rest comes from the
// default skin.
import { defineSkin } from "@game-demos/shared/skin";

export const nightSkin = defineSkin({
  id: "night",
  nameKey: "rock-paper-scissors.skin.night",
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
  },
  colors: { avatar: "#ff7ad9", heart: "#ff7ad9" },
  wording: { "rock-paper-scissors.brand": "Rock Paper Scissors: After Dark" },
});
