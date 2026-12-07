// live-roulette's burgundy skin: wine-red felt and silver trim. Names only
// what it changes; the rest (the pockets, the colours sampled from the
// footage, the music) comes from the default skin.
import { defineSkin } from "@game-demos/shared/skin";

export const burgundySkin = defineSkin({
  id: "burgundy",
  nameKey: "live-roulette.skin.burgundy",
  tokens: {
    bg: "#140609",
    surface: "#22090f",
    "surface-raised": "#2f0e16",
    text: "#f7eef0",
    "text-muted": "#d6bfc4",
    accent: "#c9ced6",
    "accent-text": "#140609",
    border: "#7b828c",
  },
  colors: {
    ink: "#140609",
    felt: "#5c1424",
    "felt-light": "#7a1f33",
    "felt-deep": "#2e0a12",
    gold: "#c9ced6",
    "gold-bright": "#eef1f5",
    "gold-deep": "#7b828c",
    ivory: "#f7eef0",
  },
});
