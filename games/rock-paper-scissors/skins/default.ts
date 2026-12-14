// Bato Bato Pick's look (the rock-paper-scissors game's default skin), sampled
// from its design: a moonlit forest night, smoked liquid glass in steel bevels,
// obsidian plaques with ember cracks, gold engraved lettering, red, gold and
// steel outcome badges, embossed chips and the glow in the Place Bet's onyx.
// Its colour slots paint everything the panel draws in CSS (web/look.tsx); the pictures
// are the game's files (assets/files.ts). It sets every colour, so the game
// looks the same in the site's light and dark modes. The display face is
// Cinzel, which the site loads; the body is the system's book serif.
import { defineSkin } from "@game-demos/shared/skin";
import { GLOWS, tierGlowSlots } from "./glows";

export const defaultSkin = defineSkin({
  id: "default",
  nameKey: "rock-paper-scissors.skin.default",
  tokens: {
    bg: "#070c0e",
    surface: "#12191c",
    "surface-raised": "#1c2529",
    text: "#f4ead2",
    "text-muted": "#c2b79f",
    accent: "#e0a24a",
    "accent-text": "#1b1005",
    border: "#8b9296",
    danger: "#ff8f8f",
    success: "#a5dfa0",
    "radius-md": "0.75rem",
    "font-display": "var(--font-cinzel)",
    "font-body":
      '"Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", Georgia, serif',
  },
  colors: {
    avatar: "#dcae6e",
    heart: "#ff5466",
    ink: "#030605",
    shine: "#ffffff",
    "night-top": "#0e1b21",
    "night-mid": "#2a4150",
    "night-cloud": "#466779",
    "night-low": "#142019",
    "night-ground": "#0a0d08",
    moon: "#eef0f1",
    glass: "#10171a",
    "glass-hi": "#2a3436",
    stone: "#12171b",
    "stone-hi": "#2b3236",
    "steel-light": "#eef1f2",
    steel: "#a5abae",
    "steel-low": "#5c6266",
    "steel-deep": "#1b1f22",
    "gold-light": "#f6e4b9",
    gold: "#dcae6e",
    "gold-low": "#9c6a35",
    "gold-deep": "#3d2410",
    bronze: "#b88a52",
    ...GLOWS.forest,
    timer: "#ff8a00",
    "timer-hot": "#ffbb01",
    "timer-shine": "#feca01",
    win: "#d9b86a",
    "win-deep": "#7e581e",
    lose: "#b3334a",
    "lose-deep": "#4e0a15",
    tie: "#b5bec4",
    "tie-deep": "#2a333a",
    jade: "#2f6e4c",
    "jade-deep": "#10261b",
    // Roster Select's tables: each tier's frame, after the roster mockup.
    forest: "#3d6a45",
    "forest-deep": "#0f1f15",
    water: "#2f6a8a",
    "water-deep": "#0b1d2a",
    hex: "#5e4a86",
    "hex-deep": "#18122a",
    visayan: "#8a6234",
    "visayan-deep": "#26170b",
    pantheon: "#56657e",
    "pantheon-deep": "#131a26",
    // Each tier's glow, for Roster Select's Lock Selection button (glows.ts).
    ...tierGlowSlots(),
  },
});
