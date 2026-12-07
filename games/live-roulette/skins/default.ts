// live-roulette's default skin: the demo's casino look, green felt and gold
// trim, in Cinzel. It sets every token and colour slot. The print-* and
// table-* colours were sampled from the dealer footage (the manifest's
// reference frame), so the layout drawn on her table sits in with the felt;
// other skins leave them alone.
import { defineSkin } from "@game-demos/shared/skin";

export const defaultSkin = defineSkin({
  id: "default",
  nameKey: "live-roulette.skin.default",
  tokens: {
    bg: "#07140e",
    surface: "#0d2419",
    "surface-raised": "#143222",
    text: "#fbf6e9",
    "text-muted": "#cfc6a8",
    accent: "#d4af37",
    "accent-text": "#07140e",
    border: "#8a6d1d",
    danger: "#ff8a8a",
    success: "#9be3a8",
    "font-display": "var(--font-cinzel)",
    "radius-md": "0.75rem",
    "radius-lg": "1rem",
  },
  sounds: {
    "music-1": "sounds/bg-1.mp3",
    "music-2": "sounds/bg-2.mp3",
  },
  colors: {
    ink: "#07140e",
    felt: "#145c3a",
    "felt-light": "#1f7a4d",
    "felt-deep": "#0a2e1f",
    gold: "#d4af37",
    "gold-bright": "#f5e08a",
    "gold-deep": "#8a6d1d",
    ivory: "#fbf6e9",
    crimson: "#b3122e",
    "crimson-deep": "#6e0b1c",
    "pocket-red": "#b3122e",
    "pocket-black": "#141414",
    "pocket-green": "#1b7a45",
    "chip-red": "#b3122e",
    "chip-black": "#1d1d1d",
    "chip-green": "#1b7a45",
    "chip-blue": "#1d4ea8",
    "chip-purple": "#6b2fa3",
    "print-line": "#c9c0a2",
    "print-red": "#b22335",
    "print-black": "#071016",
    "print-green": "#00685d",
    "print-number": "#dcd3b6",
    "print-text": "#d2c9ab",
    "table-felt": "#024b4f",
    "table-felt-mid": "#013e42",
    "table-felt-deep": "#002c30",
    shade: "#000000",
  },
});
