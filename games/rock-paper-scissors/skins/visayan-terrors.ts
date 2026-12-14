// Visayan Terrors (Kabisayaan): Bato Bato Pick in the jungle, after the
// designer's Visayan Terrors cards. The Bungisngis, the Mangkukulam and the
// Wakwak play bato, papel and gunting by the designer's stream and hut. The
// glass is a dark hardwood in bronze-brown frames, as the cards are, the
// lettering stays gold, and what burned in the village (the embers, the Place
// Bet's onyx, the timer's fuse) glows the fireflies' emerald. It swaps the
// village's pictures for its own (assets/files.ts, VISAYAN_TERRORS) and names
// its creatures in the wording; the rest comes from the default skin.
import { defineSkin } from "@game-demos/shared/skin";
import { ART, VISAYAN_TERRORS, type ArtName } from "../assets/files";
import { GLOWS } from "./glows";

export const visayanTerrorsSkin = defineSkin({
  id: "visayan-terrors",
  nameKey: "rock-paper-scissors.skin.visayan-terrors",
  tokens: {
    bg: "#120e09",
    surface: "#1f1810",
    "surface-raised": "#2c2318",
    text: "#f4ead2",
    "text-muted": "#c8b9a0",
    border: "#9a8a70",
  },
  colors: {
    ink: "#070503",
    "night-top": "#1d2a18",
    "night-mid": "#3d5a33",
    "night-cloud": "#7a9a6a",
    "night-low": "#1a2614",
    "night-ground": "#0d120a",
    moon: "#fff4d6",
    glass: "#18120c",
    "glass-hi": "#3a2d20",
    stone: "#17120c",
    "stone-hi": "#3b3023",
    "steel-light": "#f3eadb",
    steel: "#b9a687",
    "steel-low": "#6e5f48",
    "steel-deep": "#221b12",
    ...GLOWS.visayan,
    timer: "#24a85a",
    "timer-hot": "#52dc86",
    "timer-shine": "#a6f5c2",
    tie: "#c3b8a4",
    "tie-deep": "#3a3125",
  },
  wording: {
    "rock-paper-scissors.brand.cast": "Bungisngis Mangkukulam Wakwak",
    "rock-paper-scissors.brand.tagline": "Duel of the wilds",
    "rock-paper-scissors.card.rock": "Bungisngis",
    "rock-paper-scissors.card.paper": "Mangkukulam",
    "rock-paper-scissors.card.scissors": "Wakwak",
    "rock-paper-scissors.card.rock.handNote": "(Club / fist)",
    "rock-paper-scissors.card.paper.handNote": "(Curse / palm)",
    "rock-paper-scissors.card.scissors.handNote": "(Talons / claws)",
    "rock-paper-scissors.payouts.cycle":
      "Bungisngis beats Wakwak, Wakwak beats Mangkukulam, Mangkukulam beats Bungisngis",
  },
  files: Object.fromEntries(
    (Object.entries(VISAYAN_TERRORS) as [ArtName, string][]).map(
      ([name, file]) => [ART[name], file]
    )
  ),
});
