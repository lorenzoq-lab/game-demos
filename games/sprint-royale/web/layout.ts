// Sprint Royale's stage: slots-demo's base-game composition for its
// 1712×912 reference, measured from the sprites' canvases. The panel scales
// the stage as one piece.
import { scaleSprite, ui, type UiSprite } from "./sprites";

export const stage = { width: 1712, height: 912 } as const;

/** Cabinet width share of the stage. Reel artwork uses this same scale. */
const cabinetWidthRatio = 0.61;
export const uiScale =
  (stage.width * cabinetWidthRatio) / ui.reels.cabinet.width;

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function box(rect: Rect, zIndex?: number) {
  return {
    position: "absolute" as const,
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    zIndex,
  };
}

const cabinetSprite = scaleSprite(ui.reels.cabinet, uiScale);
const cabinetX = Math.round((stage.width - cabinetSprite.width) / 2);
const cabinetBottom = Math.round(stage.height * 0.8);
const cabinetY = cabinetBottom - cabinetSprite.height;

const hole = { x: 129, y: 164, width: 1327, height: 683 };
const bedCanvas = { width: 959, height: 505 };
const bedOpaque = { x: 8, y: 8, width: 943, height: 488 };
const bedFit = Math.min(
  hole.width / bedOpaque.width,
  hole.height / bedOpaque.height
);
const bedNative = {
  x:
    hole.x + (hole.width - bedOpaque.width * bedFit) / 2 - bedOpaque.x * bedFit,
  y:
    hole.y +
    (hole.height - bedOpaque.height * bedFit) / 2 -
    bedOpaque.y * bedFit,
  width: bedCanvas.width * bedFit,
  height: bedCanvas.height * bedFit,
};

function fromCabinet(
  x: number,
  y: number,
  width: number,
  height: number
): Rect {
  return {
    x: Math.round(cabinetX + x * uiScale),
    y: Math.round(cabinetY + y * uiScale),
    width: Math.round(width * uiScale),
    height: Math.round(height * uiScale),
  };
}

function fromBed(x: number, y: number, width: number, height: number): Rect {
  return fromCabinet(
    bedNative.x + (x / bedCanvas.width) * bedNative.width,
    bedNative.y + (y / bedCanvas.height) * bedNative.height,
    (width / bedCanvas.width) * bedNative.width,
    (height / bedCanvas.height) * bedNative.height
  );
}

const lanePitch = 188.17250945775535;
const laneSlot = {
  x: 13,
  width: 180.17250945775535,
  y: 13,
  height: 477.3770491803279,
};
const laneOpaque = { x: 7, y: 7, width: 182, height: 479 };
const laneCanvas = { width: 197, height: 494 };
const laneAlign = Math.min(
  laneSlot.width / laneOpaque.width,
  laneSlot.height / laneOpaque.height
);

const measuredSlots: Rect[] = [];
const measuredLaneArt: Rect[] = [];

for (let index = 0; index < 5; index += 1) {
  const slotX = laneSlot.x + index * lanePitch;
  measuredSlots.push(
    fromBed(slotX, laneSlot.y, laneSlot.width, laneSlot.height)
  );
  measuredLaneArt.push(
    fromBed(
      slotX +
        (laneSlot.width - laneOpaque.width * laneAlign) / 2 -
        laneOpaque.x * laneAlign,
      laneSlot.y +
        (laneSlot.height - laneOpaque.height * laneAlign) / 2 -
        laneOpaque.y * laneAlign,
      laneCanvas.width * laneAlign,
      laneCanvas.height * laneAlign
    )
  );
}

const columnWidth = measuredSlots[0]!.width;
const columnHeight = measuredSlots[0]!.height;
const columnSpan = measuredSlots[4]!.x - measuredSlots[0]!.x;
const columnPitch = Math.round(columnSpan / 4);
const columnOrigin =
  measuredSlots[0]!.x + Math.round((columnSpan - columnPitch * 4) / 2);

const slots: Rect[] = measuredSlots.map((slot, index) => ({
  x: columnOrigin + index * columnPitch,
  y: slot.y,
  width: columnWidth,
  height: columnHeight,
}));

const laneArt: Rect[] = measuredLaneArt.map((art, index) => ({
  ...art,
  x: art.x + (slots[index]!.x - measuredSlots[index]!.x),
  y: art.y,
}));

/** Fraction of each cell kept clear of the reel edges. Shared by symbols and win frames. */
export const symbolInset = { x: 0.12, y: 0.11 } as const;

const consoleWidthRatio = 0.92;
const consoleScale =
  (stage.width * consoleWidthRatio) / ui.panels.console.width;
const consoleSprite = scaleSprite(ui.panels.console, consoleScale);
/** Gold frame of panel_console_blank, in the artwork's own pixels. Excludes the drop shadow. */
const consoleFrame = { left: 79, top: 82, right: 1590, bottom: 202 } as const;
const consoleOpaqueBottom = Math.round(237 * consoleScale);

const consoleRect: Rect = {
  x: Math.round((stage.width - consoleSprite.width) / 2),
  y: stage.height - 10 - consoleOpaqueBottom,
  width: consoleSprite.width,
  height: consoleSprite.height,
};

const frameLeft = consoleRect.x + consoleFrame.left * consoleScale;
const frameRight = consoleRect.x + consoleFrame.right * consoleScale;
const frameCenterY =
  consoleRect.y + ((consoleFrame.top + consoleFrame.bottom) / 2) * consoleScale;

type OpaqueBounds = { x: number; y: number; width: number; height: number };

/** Visible pixels of each console sprite. Gaps are measured between these, not the transparent canvas. */
const visible = {
  paytable: { x: 20, y: 10, width: 73, height: 66 },
  balance: { x: 8, y: 8, width: 291, height: 82 },
  totalBet: { x: 8, y: 8, width: 337, height: 82 },
  win: { x: 8, y: 8, width: 223, height: 82 },
  turbo: { x: 29, y: 10, width: 54, height: 67 },
  autoplay: { x: 15, y: 10, width: 82, height: 67 },
  spin: { x: 15, y: 11, width: 162, height: 169 },
  bet: { x: 14, y: 12, width: 44, height: 46 },
} as const satisfies Record<string, OpaqueBounds>;

const spinScale = consoleScale * 0.98;
/** Share of the spin button that sits past the console's right gold edge. */
const spinOverhang = 0.34;

function centered(
  sprite: UiSprite,
  x: number,
  bounds: OpaqueBounds,
  scale = consoleScale
): Rect {
  const scaled = scaleSprite(sprite, scale);

  return {
    x: Math.round(x),
    y: Math.round(frameCenterY - (bounds.y + bounds.height / 2) * scale),
    width: scaled.width,
    height: scaled.height,
  };
}

const spinSized = scaleSprite(ui.buttons.spin.default, spinScale);
const spinX = frameRight - spinSized.width * (1 - spinOverhang);
const spinOpaqueLeft = spinX + visible.spin.x * spinScale;

const consoleSections: { sprite: UiSprite; bounds: OpaqueBounds }[] = [
  { sprite: ui.buttons.paytable.labeled!, bounds: visible.paytable },
  { sprite: ui.panels.balance, bounds: visible.balance },
  { sprite: ui.panels.totalBet, bounds: visible.totalBet },
  { sprite: ui.panels.win, bounds: visible.win },
  { sprite: ui.buttons.turbo.labeled!, bounds: visible.turbo },
  { sprite: ui.buttons.autoplay.labeled!, bounds: visible.autoplay },
];

const visibleWidth = consoleSections.reduce(
  (sum, section) => sum + section.bounds.width * consoleScale,
  0
);
/** One gap before Paytable and one gap between every following section, including Spin. */
const sectionGap =
  (spinOpaqueLeft - frameLeft - visibleWidth) / (consoleSections.length + 1);

let visibleCursor = frameLeft + sectionGap;
const placedSections = consoleSections.map((section) => {
  const rect = centered(
    section.sprite,
    visibleCursor - section.bounds.x * consoleScale,
    section.bounds
  );
  visibleCursor += section.bounds.width * consoleScale + sectionGap;
  return rect;
});

const [paytable, balance, totalBet, win, turbo, autoplay] = placedSections as [
  Rect,
  Rect,
  Rect,
  Rect,
  Rect,
  Rect,
];
const spin = centered(ui.buttons.spin.default, spinX, visible.spin, spinScale);

const betButton = scaleSprite(ui.buttons.betMinus.default, consoleScale);
const betEdgeGap = 8;
const betLabelGap = 10;
const panelFill = visible.balance.x * consoleScale;

function betButtonRect(side: "left" | "right"): Rect {
  const fillLeft = totalBet.x + panelFill;
  const fillRight = totalBet.x + totalBet.width - panelFill;
  const visualWidth = visible.bet.width * consoleScale;
  const visualLeft =
    side === "left"
      ? fillLeft + betEdgeGap
      : fillRight - betEdgeGap - visualWidth;

  return {
    x: Math.round(visualLeft - visible.bet.x * consoleScale),
    y: Math.round(
      frameCenterY - (visible.bet.y + visible.bet.height / 2) * consoleScale
    ),
    width: betButton.width,
    height: betButton.height,
  };
}

const betMinus = betButtonRect("left");
const betPlus = betButtonRect("right");

/** Shared insets for the Balance, Total Bet, and Win readouts. */
export const consoleSpacing = {
  panelPad: 14,
  labelGap: 6,
  betTextInset: Math.round(
    panelFill + betEdgeGap + visible.bet.width * consoleScale + betLabelGap
  ),
} as const;

const ready = scaleSprite(ui.badges.ready, uiScale);
/** Blue channel between the cabinet's lower gold borders, in cabinet pixels. */
const readyRail = { top: 876, bottom: 916 } as const;
const railCenter = (readyRail.top + readyRail.bottom) / 2;

/** Opaque circle inside the 80×80 sound and settings sprites. */
const headerVisible = { x: 15, y: 13, width: 50, height: 53 } as const;
const headerButtonScale = 1.12;
const sound = scaleSprite(ui.buttons.sound.default, headerButtonScale);
const headerVisibleX =
  (headerVisible.x / ui.buttons.sound.default.width) * sound.width;
const headerVisibleY =
  (headerVisible.y / ui.buttons.sound.default.height) * sound.height;
const headerVisibleWidth =
  (headerVisible.width / ui.buttons.sound.default.width) * sound.width;
const headerGap = 12;
const headerRight = 28;
const headerTop = 20;
const settings: Rect = {
  x: Math.round(
    stage.width - headerRight - headerVisibleWidth - headerVisibleX
  ),
  y: Math.round(headerTop - headerVisibleY),
  width: sound.width,
  height: sound.height,
};
const soundRect: Rect = {
  ...settings,
  x: Math.round(settings.x - headerGap - headerVisibleWidth),
};
const headerPitch = settings.x - soundRect.x;
const information: Rect = { ...soundRect, x: soundRect.x - headerPitch };
const tutorialSize = ui.buttons.tutorial.default;
const tutorial: Rect = {
  x: Math.round(
    information.x - headerPitch + (information.width - tutorialSize.width) / 2
  ),
  // The Tutorial faces share the header's centre on a tighter canvas.
  y: Math.round(information.y + (information.height - tutorialSize.height) / 2),
  width: tutorialSize.width,
  height: tutorialSize.height,
};

const frameOverlap = 72;
const edge = 4;
const linaWidth = cabinetX + frameOverlap - edge;
const linaHeight = Math.round(linaWidth * (1380 / 1014));
const haneaHeight = linaHeight;
const haneaWidth = Math.round(haneaHeight * (912 / 1330));
const plinth = scaleSprite(
  ui.panels.plinth,
  (linaWidth / ui.panels.plinth.width) * 0.82
);
const strut = scaleSprite(ui.panels.strut, uiScale * 1.15);
const logoWidth = Math.round(stage.width * 0.33);
const logoHeight = Math.round(logoWidth * (976 / 2416));
const plinthY = cabinetBottom - Math.round(plinth.height * 0.7);
const feetY = plinthY + Math.round(plinth.height * 0.5);

function plinthRect(character: Rect): Rect {
  return {
    x: Math.round(character.x + (character.width - plinth.width) / 2),
    y: plinthY,
    width: plinth.width,
    height: plinth.height,
  };
}

const lina: Rect = {
  x: edge,
  y: feetY - linaHeight,
  width: linaWidth,
  height: linaHeight,
};
/**
 * Horizontal center of the torso, measured from the source artwork.
 * Both files have equal transparent padding, so the PNG box center is not
 * the body center. Hanea's extended hand pulls her box to the right of her torso.
 */
const linaArt = { width: 1014, bodyCenter: 488.3 } as const;
const haneaArt = { width: 912, bodyCenter: 383.1, opaqueRight: 894 } as const;
const linaPlinthBox = plinthRect(lina);
const linaBodyX = lina.x + (linaArt.bodyCenter / linaArt.width) * lina.width;
const bodyToPlinth = linaPlinthBox.x + linaPlinthBox.width / 2 - linaBodyX;
const haneaOpaqueRight = (haneaArt.opaqueRight / haneaArt.width) * haneaWidth;
const haneaXMax = stage.width - edge - haneaOpaqueRight;
const haneaPlinthAnchor = stage.width - edge - haneaWidth / 2;
const haneaX = Math.round(
  Math.min(
    haneaXMax,
    haneaPlinthAnchor -
      bodyToPlinth -
      (haneaArt.bodyCenter / haneaArt.width) * haneaWidth
  )
);
const hanea: Rect = {
  x: haneaX,
  y: feetY - haneaHeight,
  width: haneaWidth,
  height: haneaHeight,
};
const haneaBodyX =
  hanea.x + (haneaArt.bodyCenter / haneaArt.width) * hanea.width;
const haneaPlinthCenter = haneaBodyX + bodyToPlinth;

const strutY =
  cabinetY + cabinetSprite.height - Math.round(strut.height * 0.28);

export const layout = {
  cabinet: {
    x: cabinetX,
    y: cabinetY,
    width: cabinetSprite.width,
    height: cabinetSprite.height,
  },
  bed: fromCabinet(bedNative.x, bedNative.y, bedNative.width, bedNative.height),
  slots,
  laneArt,
  window: fromCabinet(hole.x, hole.y, hole.width, hole.height),
  status: {
    x: cabinetX + Math.round((cabinetSprite.width - ready.width) / 2),
    y: cabinetY + Math.round(railCenter * uiScale - ready.height / 2),
    width: ready.width,
    height: ready.height,
  },
  console: consoleRect,
  paytable,
  balance,
  totalBet,
  win,
  turbo,
  autoplay,
  spin,
  betMinus,
  betPlus,
  struts: [
    {
      x: cabinetX + Math.round(cabinetSprite.width * 0.2),
      y: strutY,
      width: strut.width,
      height: strut.height,
    },
    {
      x:
        cabinetX +
        cabinetSprite.width -
        Math.round(cabinetSprite.width * 0.2) -
        strut.width,
      y: strutY,
      width: strut.width,
      height: strut.height,
    },
  ] satisfies Rect[],
  logo: {
    x: Math.round((stage.width - logoWidth) / 2),
    y: -28,
    width: logoWidth,
    height: logoHeight,
  },
  information,
  tutorial,
  sound: soundRect,
  settings,
  lina,
  hanea,
  linaPlinth: plinthRect(lina),
  haneaPlinth: {
    x: Math.round(haneaPlinthCenter - plinth.width / 2),
    y: plinthY,
    width: plinth.width,
    height: plinth.height,
  },
};

export function cellRect(reel: number, row: number): Rect {
  const slot = slots[reel];

  if (!slot) {
    throw new Error(`Missing reel slot: ${reel}`);
  }

  const rowHeight = Math.floor(slot.height / 3);
  const rowOffset = Math.floor((slot.height - rowHeight * 3) / 2);

  return {
    x: slot.x,
    y: slot.y + rowOffset + row * rowHeight,
    width: slot.width,
    height: rowHeight,
  };
}

export function symbolRect(reel: number, row: number): Rect {
  const cell = cellRect(reel, row);
  const insetX = Math.round(cell.width * symbolInset.x);
  const insetY = Math.round(cell.height * symbolInset.y);

  return {
    x: cell.x + insetX,
    y: cell.y + insetY,
    width: cell.width - insetX * 2,
    height: cell.height - insetY * 2,
  };
}
