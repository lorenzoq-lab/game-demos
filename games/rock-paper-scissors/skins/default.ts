// Elements Duel's look (the rock-paper-scissors game's default skin): the
// design's twilight purples, a light magenta accent after its Place Bet button and
// gold lettering outlined in deep ink. Its colour slots also paint the
// frames, buttons, chips and sky that the panel draws in CSS (web/look.ts);
// the pictures are the game's files (assets/files.ts). It sets every colour, so the game looks the
// same in the site's light and dark modes. The rounded display face is the
// system's (SF Pro Rounded on Apple devices): the design's own lettering
// would need a font file.
import { defineSkin } from "@game-demos/shared/skin";

export const defaultSkin = defineSkin({
  id: "default",
  nameKey: "rock-paper-scissors.skin.default",
  tokens: {
    bg: "#2a1468",
    surface: "#3a1f7e",
    "surface-raised": "#4c2a9c",
    text: "#ffffff",
    "text-muted": "#e6d8ff",
    accent: "#ff8cf0",
    "accent-text": "#2a1150",
    border: "#e8b04a",
    danger: "#ff8a95",
    success: "#7ee2a1",
    "radius-md": "0.75rem",
    "font-display":
      'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif',
  },
  colors: {
    avatar: "#ffd24a",
    heart: "#ff4d6a",
    gold: "#ffd65c",
    ink: "#241050",
    shine: "#ffffff",
    "sky-top": "#9a78f7",
    "sky-mid": "#f79ad8",
    "sky-glow": "#ffe1c4",
    "sky-low": "#c766b4",
    "sky-bottom": "#7a3aa8",
    panel: "#2a1468",
    "panel-hi": "#4c2a9c",
    row: "#3a1f84",
    "rim-light": "#fff1b8",
    rim: "#f5c254",
    "rim-low": "#d98b2b",
    "rim-deep": "#7a3a1c",
    fire: "#ff6a4a",
    "fire-deep": "#d21f36",
    water: "#6ad2ff",
    "water-deep": "#1c74e6",
    grass: "#b4ec58",
    "grass-deep": "#2ba63a",
    tie: "#5d5cae",
    "tie-deep": "#34337a",
    magenta: "#f866e4",
    "magenta-deep": "#b11ea6",
    coal: "#3a2f44",
  },
});
