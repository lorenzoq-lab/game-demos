// Nightmares & Hexes (Kadiliman): Bato Bato Pick under a blood moon, after
// the designer's Nightmares & Hexes cards. The Sarangay, the Batibat and the
// Sigbin play bato, papel and gunting in the designer's cursed hamlet. The
// glass is a bruised plum in slate-violet frames, the lettering stays gold,
// and what burned in the village (the embers, the Place Bet's onyx, the
// timer's fuse) burns the moon's crimson. It swaps the village's pictures for
// its own (assets/files.ts, NIGHTMARES_HEXES) and names its creatures in the
// wording; the rest comes from the default skin.
import { defineSkin } from "@game-demos/shared/skin";
import { ART, NIGHTMARES_HEXES, type ArtName } from "../assets/files";
import { GLOWS } from "./glows";

export const nightmaresHexesSkin = defineSkin({
  id: "nightmares-hexes",
  nameKey: "rock-paper-scissors.skin.nightmares-hexes",
  tokens: {
    bg: "#0d0911",
    surface: "#191220",
    "surface-raised": "#251b2f",
    text: "#f2e9d5",
    "text-muted": "#c0b2c6",
    border: "#948aa6",
  },
  colors: {
    ink: "#060308",
    "night-top": "#1a0f1f",
    "night-mid": "#4a2238",
    "night-cloud": "#7a3a52",
    "night-low": "#221622",
    "night-ground": "#0c080c",
    moon: "#ffd0c8",
    glass: "#140e1b",
    "glass-hi": "#2e2340",
    stone: "#130e18",
    "stone-hi": "#2e2537",
    "steel-light": "#f0eaf6",
    steel: "#ab9fbc",
    "steel-low": "#605670",
    "steel-deep": "#1c1724",
    ...GLOWS.hex,
    timer: "#dc2a4c",
    "timer-hot": "#ff5d79",
    "timer-shine": "#ffa3b4",
    tie: "#b9b0c6",
    "tie-deep": "#2b2436",
    jade: "#5a3c78",
    "jade-deep": "#1e132e",
  },
  wording: {
    "rock-paper-scissors.brand.cast": "Sarangay Batibat Sigbin",
    "rock-paper-scissors.brand.tagline": "Duel of the dark",
    "rock-paper-scissors.card.rock": "Sarangay",
    "rock-paper-scissors.card.paper": "Batibat",
    "rock-paper-scissors.card.scissors": "Sigbin",
    "rock-paper-scissors.card.rock.handNote": "(Horns / fist)",
    "rock-paper-scissors.card.paper.handNote": "(Smother / palm)",
    "rock-paper-scissors.card.scissors.handNote": "(Fangs / claws)",
    "rock-paper-scissors.payouts.cycle":
      "Sarangay beats Sigbin, Sigbin beats Batibat, Batibat beats Sarangay",
  },
  files: Object.fromEntries(
    (Object.entries(NIGHTMARES_HEXES) as [ArtName, string][]).map(
      ([name, file]) => [ART[name], file]
    )
  ),
});
