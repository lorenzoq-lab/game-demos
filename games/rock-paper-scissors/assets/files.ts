// Bato Bato Pick's art: each picture the panel draws, by name, and the file
// (asset key) it is drawn from. The background is the designer's own picture
// of the village at night, used whole. The rest was lifted whole from the
// design mockup (assets/src/bato-bato-pick/source/mockup.webp) by the script
// beside it (slice.cjs.txt): the card backs, VS in its flames, the fighters'
// portraits, the hand pictograms, the history heads, the coin stack, the
// candles, and the coins and skull on the ground. Nothing in them is painted
// in: the glass, frames, plaques, buttons, badges, chips and lettering are
// drawn in CSS (web/look.tsx), so they stay sharp at any size. The first
// scenery cuts (scene-*.webp) and the Elements Duel look's sources (in
// assets/src/art and assets/src/source) stay in the sources, unused.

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
} as const;

export type ArtName = keyof typeof ART;
