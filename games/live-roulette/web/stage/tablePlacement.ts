// Where the drawn betting layout sits on the filmed table, from the dealer
// manifest's playing area. Processing puts every clip's table in the same
// place, so one placement fits them all: no stabilisation, no tracking.
// Ported from roulette-demo's stage/tablePlacement.ts. Pure.
import {
  invert,
  project,
  rectToQuad,
  toMatrix3d,
  type Bounds,
  type QuadCoords,
} from "../geometry/homography";
import { makeLayout, type Layout, type Rect } from "../geometry/layout";
import type { FeltColors, PlayingArea, Point } from "./dealerManifest";

/** Layout units per number cell. Chip sizes on the table assume this. */
const CELL = 60;
/** Room around the felt patch for its feathered edge, in layout units. */
const FEATHER_PAD = 24;

export interface TablePlacement {
  /** The footage's size. The table layers are laid out in its pixels. */
  width: number;
  height: number;
  /** The drawn layout, proportioned like the one printed on the felt. */
  layout: Layout;
  /**
   * Felt drawn under the layout to hide the printed one, in layout units. It
   * stops short of her hands, the chips and the card shoe.
   */
  feltPatch: Point[];
  /** The same patch in video pixels, as the manifest gives it. */
  feltOutline: Point[];
  /** The filmed felt's colours, to paint the patch with, if measured. */
  feltColors: FeltColors | null;
  /** The element the flat layout is drawn in, in layout units. */
  flatBox: Rect;
  /** CSS transform laying the flat box onto the table. */
  flatTransform: string;
  /** Video y of the drawn layout's bottom edge, which must stay on screen. */
  bottom: number;
  /** A point on the drawn layout, in video pixels. */
  toVideo(x: number, y: number): { x: number; y: number };
  /**
   * How a flat disc of radius `r` (layout units) at (x, y) looks in the
   * footage: its centre and the half-axes of the ellipse it becomes.
   */
  discOnTable(
    x: number,
    y: number,
    r: number
  ): { x: number; y: number; rx: number; ry: number };
}

export function placeTable(
  area: PlayingArea,
  width: number,
  height: number
): TablePlacement {
  const { cells, grid: corners } = area.layout;
  const layout = makeLayout({
    cellW: CELL,
    cellH: CELL,
    zeroW: CELL * cells.zero,
    columnW: CELL * cells.column,
    boxH: CELL * cells.dozens,
    evenMoneyH: CELL * cells.evenMoney,
  });
  const { grid } = layout;
  const gridBounds = (dx = 0, dy = 0): Bounds => ({
    x0: grid.x - dx,
    x1: grid.x + grid.w - dx,
    y0: grid.y - dy,
    y1: grid.y + grid.h - dy,
  });
  const quad = corners.flat() as unknown as QuadCoords;
  const toFrame = rectToQuad(gridBounds(), quad);
  const fromFrame = invert(toFrame);

  const feltPatch = area.felt.map(([x, y]): Point => {
    const p = project(fromFrame, x, y);
    return [p.x, p.y];
  });
  const xs = feltPatch.map(([x]) => x);
  const ys = feltPatch.map(([, y]) => y);
  const x0 = Math.min(...xs) - FEATHER_PAD;
  const y0 = Math.min(...ys) - FEATHER_PAD;
  const flatBox = {
    x: x0,
    y: y0,
    w: Math.max(...xs) + FEATHER_PAD - x0,
    h: Math.max(...ys) + FEATHER_PAD - y0,
  };

  const toVideo = (x: number, y: number) => project(toFrame, x, y);
  const span = (ax: number, ay: number, bx: number, by: number) => {
    const a = toVideo(ax, ay);
    const b = toVideo(bx, by);
    return Math.hypot(b.x - a.x, b.y - a.y) / 2;
  };

  return {
    width,
    height,
    layout,
    feltPatch,
    feltOutline: area.felt,
    feltColors: area.feltColors ?? null,
    flatBox,
    flatTransform: toMatrix3d(rectToQuad(gridBounds(x0, y0), quad)),
    bottom: Math.ceil(
      Math.max(...[0, layout.width].map((x) => toVideo(x, layout.height).y))
    ),
    toVideo,
    discOnTable(x, y, r) {
      const centre = toVideo(x, y);
      return {
        x: centre.x,
        y: centre.y,
        rx: span(x - r, y, x + r, y),
        ry: span(x, y - r, x, y + r),
      };
    },
  };
}
