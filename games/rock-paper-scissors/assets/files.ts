// Elements Duel's art: each picture the panel draws, by name, and the file
// (asset key) it is drawn from. They were lifted whole from the design
// mockup (assets/src/source/mockup.webp) by assets/src/source/slice.cjs.txt:
// the logo, VS, the coin, the element icons, plus and minus, the cycle card
// and three corners of the scene, faded at their inner edges. Nothing in
// them is painted in: the frames, buttons, chips and sky are drawn in CSS
// (web/look.ts), so they stay sharp at any size.

export const ART = {
  logo: "art/logo.webp",
  coin: "art/coin.webp",
  vs: "art/vs.webp",
  cycle: "art/cycle.webp",
  iconFire: "art/icon-fire.webp",
  iconWater: "art/icon-water.webp",
  iconGrass: "art/icon-grass.webp",
  iconFireBig: "art/icon-fire-big.webp",
  iconWaterBig: "art/icon-water-big.webp",
  iconGrassBig: "art/icon-grass-big.webp",
  buttonMinus: "art/button-minus.webp",
  buttonPlus: "art/button-plus.webp",
  cornerTop: "art/corner-top.webp",
  cornerBottom: "art/corner-bottom.webp",
  cornerBottomRight: "art/corner-bottom-right.webp",
} as const;

export type ArtName = keyof typeof ART;
