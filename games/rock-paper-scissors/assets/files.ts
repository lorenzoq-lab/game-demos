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
// assets/src/source) stay in the sources, unused.

const DIR = "bato-bato-pick/art";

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
} as const;

export type ArtName = keyof typeof ART;
