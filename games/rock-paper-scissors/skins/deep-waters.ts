// Deep Waters (Karagatan): Bato Bato Pick under the sea, after the designer's
// Deep Waters cards. The Bakunawa, the Sirena and the Siyokoy play bato, papel
// and gunting over the designer's sunken ruins. The glass is deep navy in
// slate-teal frames, the lettering stays gold, and what burned in the village
// (the embers, the Place Bet's molten onyx, the timer's fuse) glows the sea's
// cyan. It swaps the village's pictures for the sea's (assets/files.ts,
// DEEP_WATERS) and names its creatures in the wording; the rest comes from
// the default skin.
import { defineSkin } from "@game-demos/shared/skin";
import { ART, DEEP_WATERS, type ArtName } from "../assets/files";
import { GLOWS } from "./glows";

export const deepWatersSkin = defineSkin({
  id: "deep-waters",
  nameKey: "rock-paper-scissors.skin.deep-waters",
  tokens: {
    bg: "#04121b",
    surface: "#0b1e2a",
    "surface-raised": "#132d3b",
    text: "#f1ead3",
    "text-muted": "#a9c2c4",
    border: "#7d9fab",
  },
  colors: {
    ink: "#01080c",
    "night-top": "#052233",
    "night-mid": "#0c4a62",
    "night-cloud": "#1d7690",
    "night-low": "#0a2c38",
    "night-ground": "#04141a",
    moon: "#e4fbff",
    glass: "#081a25",
    "glass-hi": "#1b3a49",
    stone: "#0b1922",
    "stone-hi": "#223b47",
    "steel-light": "#e4f4f6",
    steel: "#8db2bc",
    "steel-low": "#4a6b76",
    "steel-deep": "#112229",
    ...GLOWS.water,
    timer: "#14a9cc",
    "timer-hot": "#45dcec",
    "timer-shine": "#a4f4ff",
    tie: "#a9c3cb",
    "tie-deep": "#1d3039",
    jade: "#1e6c6a",
    "jade-deep": "#0a2626",
  },
  wording: {
    "rock-paper-scissors.brand.cast": "Bakunawa Sirena Siyokoy",
    "rock-paper-scissors.brand.tagline": "Duel of the deep",
    "rock-paper-scissors.card.rock": "Bakunawa",
    "rock-paper-scissors.card.paper": "Sirena",
    "rock-paper-scissors.card.scissors": "Siyokoy",
    "rock-paper-scissors.card.rock.handNote": "(Coils / fist)",
    "rock-paper-scissors.card.paper.handNote": "(Tail / palm)",
    "rock-paper-scissors.card.scissors.handNote": "(Fins / claws)",
    "rock-paper-scissors.payouts.cycle":
      "Bakunawa beats Siyokoy, Siyokoy beats Sirena, Sirena beats Bakunawa",
  },
  files: Object.fromEntries(
    (Object.entries(DEEP_WATERS) as [ArtName, string][]).map(([name, file]) => [
      ART[name],
      file,
    ])
  ),
});
