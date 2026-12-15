// Bato Bato Pick's art: each picture the panel draws, by name, and the file
// (asset key) it is drawn from. The background is the designer's own picture
// of the village at night, used whole. The rest was lifted whole from the
// design mockup (assets/src/bato-bato-pick/source/mockup.webp) by the script
// beside it (slice.cjs.txt): the card backs, VS in its flames, the fighters'
// portraits, the hand pictograms, the history heads, the coin stack, the
// candles, and the coins and skull on the ground. Nothing in them is painted
// in: the glass, frames, plaques, the other buttons, badges, chips and
// lettering are drawn in CSS (web/look.tsx), so they stay sharp at any size.
// The title plaque's ember cracks are the designer's own overlay
// (bato-bato-pick/source/plaque-cracks.webp), cut into its two ends by the
// script beside it (cut-cracks.cjs.txt), each the plaque's height. The Place
// Bet button is the designer's own three layers, the amber onyx, its bronze
// frame and the frame's gold runes (bato-bato-pick/source/place-bet-*.webp),
// cropped to the button and halved by the script beside them
// (cut-place-bet.cjs.txt), still in register. The round's timer bar is the
// designer's stone frame, glowing cracks, burning edge and floating motes
// (bato-bato-pick/source/timer-*.webp), cut by cut-timer.cjs.txt; its gold
// fill is drawn in CSS, so it can drain. The first scenery cuts
// (scene-*.webp) and the Elements Duel look's sources (in assets/src/art and
// assets/src/source) stay in the sources, unused. Roster Select shows each
// creature by its own portrait (roster-*.webp, 4:5), so no skin's swap reaches
// it: the village's are cut from their strips, the sea's from their cards.
//
// Each tier has its background, drawn by the panel by tier (the village's
// scene; sceneSea and sceneHex, the designer's underwater ruins and blood-moon
// hamlet), so Roster Select can show any at any table; so is the Place Bet's
// onyx (placeBetFace, -Sea, -Hex), which lights Lock Selection too. Deep Waters
// (skins/deep-waters.ts) swaps the village's other pieces for the sea's
// (DEEP_WATERS): the Bakunawa, Sirena and Siyokoy cut from the designer's
// cards, and the village's glowing pieces turned from ember to cyan, all cut
// by deep-waters/source/cut.cjs.txt from the pictures beside it. Nightmares &
// Hexes (skins/nightmares-hexes.ts) does the same with its Sarangay, Batibat
// and Sigbin and a crimson glow (NIGHTMARES_HEXES,
// nightmares-hexes/source/cut.cjs.txt), and Visayan Terrors
// (skins/visayan-terrors.ts) with its Bungisngis, Mangkukulam and Wakwak and
// an emerald glow (VISAYAN_TERRORS, visayan-terrors/source/cut.cjs.txt); its
// background, sceneVisayan, is the designer's jungle. Visayan Pantheon
// (skins/visayan-pantheon.ts) has its Kaptan, Magwayen and Sidapa, a violet
// glow and the designer's stormy coast (VISAYAN_PANTHEON, scenePantheon,
// visayan-pantheon/source/cut.cjs.txt).

const DIR = "bato-bato-pick/art";
const SEA = "deep-waters/art";
const HEX = "nightmares-hexes/art";
const VIS = "visayan-terrors/art";
const GODS = "visayan-pantheon/art";

export const ART = {
  backSun: `${DIR}/back-sun.webp`,
  backDiamond: `${DIR}/back-diamond.webp`,
  vs: `${DIR}/vs.webp`,
  fighterAswang: `${DIR}/fighter-aswang.webp`,
  fighterManananggal: `${DIR}/fighter-manananggal.webp`,
  fighterTikbalang: `${DIR}/fighter-tikbalang.webp`,
  handGunting: `${DIR}/hand-gunting.webp`,
  handPapel: `${DIR}/hand-papel.webp`,
  handBato: `${DIR}/hand-bato.webp`,
  headAswang: `${DIR}/head-aswang.webp`,
  headManananggal: `${DIR}/head-manananggal.webp`,
  headTikbalang: `${DIR}/head-tikbalang.webp`,
  coins: `${DIR}/coins.webp`,
  candleLeft: `${DIR}/candle-left.webp`,
  candlesRight: `${DIR}/candles-right.webp`,
  scene: `${DIR}/scene.webp`,
  propsLeft: `${DIR}/props-left.webp`,
  propsRight: `${DIR}/props-right.webp`,
  plaqueCracksLeft: `${DIR}/plaque-cracks-left.webp`,
  plaqueCracksRight: `${DIR}/plaque-cracks-right.webp`,
  placeBetFace: `${DIR}/place-bet-face.webp`,
  placeBetFrame: `${DIR}/place-bet-frame.webp`,
  placeBetRunes: `${DIR}/place-bet-runes.webp`,
  timerFrame: `${DIR}/timer-frame.webp`,
  timerCracks: `${DIR}/timer-cracks.webp`,
  timerEdge: `${DIR}/timer-edge.webp`,
  timerMotesLeft: `${DIR}/timer-motes-left.webp`,
  timerMotesRight: `${DIR}/timer-motes-right.webp`,
  sceneSea: `${SEA}/scene.webp`,
  sceneHex: `${HEX}/scene.webp`,
  sceneVisayan: `${VIS}/scene.webp`,
  scenePantheon: `${GODS}/scene.webp`,
  placeBetFaceSea: `${SEA}/place-bet-face.webp`,
  placeBetFaceHex: `${HEX}/place-bet-face.webp`,
  placeBetFaceVisayan: `${VIS}/place-bet-face.webp`,
  placeBetFacePantheon: `${GODS}/place-bet-face.webp`,
  rosterTikbalang: `${DIR}/roster-tikbalang.webp`,
  rosterManananggal: `${DIR}/roster-manananggal.webp`,
  rosterAswang: `${DIR}/roster-aswang.webp`,
  rosterBakunawa: `${SEA}/roster-bakunawa.webp`,
  rosterSirena: `${SEA}/roster-sirena.webp`,
  rosterSiyokoy: `${SEA}/roster-siyokoy.webp`,
  rosterSarangay: `${HEX}/roster-sarangay.webp`,
  rosterBatibat: `${HEX}/roster-batibat.webp`,
  rosterSigbin: `${HEX}/roster-sigbin.webp`,
  rosterBungisngis: `${VIS}/roster-bungisngis.webp`,
  rosterMangkukulam: `${VIS}/roster-mangkukulam.webp`,
  rosterWakwak: `${VIS}/roster-wakwak.webp`,
  rosterKaptan: `${GODS}/roster-kaptan.webp`,
  rosterMagwayen: `${GODS}/roster-magwayen.webp`,
  rosterSidapa: `${GODS}/roster-sidapa.webp`,
} as const;

export type ArtName = keyof typeof ART;

/**
 * A tier's pictures in the village's place, by the village's name: its trio
 * (fighters and heads, bato, papel and gunting) and the village's glowing
 * pieces recoloured, all under `dir` by the same file names.
 */
function inPlaceOfVillage(
  dir: string,
  [rock, paper, scissors]: readonly [string, string, string]
): Partial<Record<ArtName, string>> {
  return {
    fighterTikbalang: `${dir}/fighter-${rock}.webp`,
    fighterManananggal: `${dir}/fighter-${paper}.webp`,
    fighterAswang: `${dir}/fighter-${scissors}.webp`,
    headTikbalang: `${dir}/head-${rock}.webp`,
    headManananggal: `${dir}/head-${paper}.webp`,
    headAswang: `${dir}/head-${scissors}.webp`,
    backSun: `${dir}/back-sun.webp`,
    backDiamond: `${dir}/back-diamond.webp`,
    vs: `${dir}/vs.webp`,
    candleLeft: `${dir}/candle-left.webp`,
    candlesRight: `${dir}/candles-right.webp`,
    plaqueCracksLeft: `${dir}/plaque-cracks-left.webp`,
    plaqueCracksRight: `${dir}/plaque-cracks-right.webp`,
    timerCracks: `${dir}/timer-cracks.webp`,
    timerEdge: `${dir}/timer-edge.webp`,
    timerMotesLeft: `${dir}/timer-motes-left.webp`,
    timerMotesRight: `${dir}/timer-motes-right.webp`,
  };
}

/** The pictures Deep Waters draws in the village's place. */
export const DEEP_WATERS = inPlaceOfVillage(SEA, [
  "bakunawa",
  "sirena",
  "siyokoy",
]);

/** The pictures Visayan Pantheon draws in the village's place. */
export const VISAYAN_PANTHEON = inPlaceOfVillage(GODS, [
  "kaptan",
  "magwayen",
  "sidapa",
]);

/** The pictures Visayan Terrors draws in the village's place. */
export const VISAYAN_TERRORS = inPlaceOfVillage(VIS, [
  "bungisngis",
  "mangkukulam",
  "wakwak",
]);

/** The pictures Nightmares & Hexes draws in the village's place. */
export const NIGHTMARES_HEXES = inPlaceOfVillage(HEX, [
  "sarangay",
  "batibat",
  "sigbin",
]);

/** The background music, in the order it plays (web/music.ts): music/ holds the songs. */
export const MUSIC = {
  velvetTide: "music/beneath-the-velvet-tide.mp3",
  finalHand: "music/after-the-final-hand.mp3",
} as const;
