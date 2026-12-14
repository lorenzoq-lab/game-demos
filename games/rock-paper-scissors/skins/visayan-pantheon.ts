// Visayan Pantheon (Kaptan's Court): Bato Bato Pick among the gods, after
// the designer's Visayan Pantheon cards. Kaptan, Magwayen and Sidapa play
// bato, papel and gunting over the designer's stormy coast, Kaptan's lightning
// on one side and Sidapa's spirit fires on the other. The glass is storm
// slate in silvered frames, the lettering stays gold, and what burned in the
// village (the embers, the Place Bet's onyx, the timer's fuse) glows the
// storm's violet. It swaps the village's pictures for its own
// (assets/files.ts, VISAYAN_PANTHEON) and names its gods in the wording; the
// rest comes from the default skin.
import { defineSkin } from "@game-demos/shared/skin";
import { ART, VISAYAN_PANTHEON, type ArtName } from "../assets/files";
import { GLOWS } from "./glows";

export const visayanPantheonSkin = defineSkin({
  id: "visayan-pantheon",
  nameKey: "rock-paper-scissors.skin.visayan-pantheon",
  tokens: {
    bg: "#0b0d13",
    surface: "#161a24",
    "surface-raised": "#212635",
    text: "#f3ecd8",
    "text-muted": "#bec4d2",
    border: "#8e97ab",
  },
  colors: {
    ink: "#04050a",
    "night-top": "#1c2230",
    "night-mid": "#4a5468",
    "night-cloud": "#8a93a8",
    "night-low": "#1e2a30",
    "night-ground": "#0c1014",
    moon: "#fff6dc",
    glass: "#10131c",
    "glass-hi": "#262c3d",
    stone: "#10131a",
    "stone-hi": "#2a3040",
    "steel-light": "#eef1f8",
    steel: "#a8b0c4",
    "steel-low": "#5d6579",
    "steel-deep": "#181c26",
    ...GLOWS.pantheon,
    timer: "#7f52e6",
    "timer-hot": "#ad86ff",
    "timer-shine": "#dacbff",
    tie: "#b9bfcc",
    "tie-deep": "#262b38",
  },
  wording: {
    "rock-paper-scissors.brand.cast": "Kaptan Magwayen Sidapa",
    "rock-paper-scissors.brand.tagline": "Duel of the gods",
    "rock-paper-scissors.card.rock": "Kaptan",
    "rock-paper-scissors.card.paper": "Magwayen",
    "rock-paper-scissors.card.scissors": "Sidapa",
    "rock-paper-scissors.card.rock.handNote": "(Thunder / fist)",
    "rock-paper-scissors.card.paper.handNote": "(Tide / palm)",
    "rock-paper-scissors.card.scissors.handNote": "(Scythe / blade)",
    "rock-paper-scissors.payouts.cycle":
      "Kaptan beats Sidapa, Sidapa beats Magwayen, Magwayen beats Kaptan",
  },
  files: Object.fromEntries(
    (Object.entries(VISAYAN_PANTHEON) as [ArtName, string][]).map(
      ([name, file]) => [ART[name], file]
    )
  ),
});
