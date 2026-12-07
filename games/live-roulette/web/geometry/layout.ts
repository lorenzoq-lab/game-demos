// Geometry of the printed betting layout, for any proportions: where every box
// is, where each bet's chip sits, and the area that takes clicks for it. Pure,
// so tests can run it. Ported from roulette-demo's layout.ts.
import { COLS, ROWS, SPOTS, type BetSpot } from "../../rules/wheel";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Proportions of a layout, in its own units. Zero is on the left. */
export interface LayoutSize {
  cellW: number;
  cellH: number;
  /** The zero box. */
  zeroW: number;
  /** The "2 to 1" boxes on the right. */
  columnW: number;
  /** The dozens row, and the even-money row below it unless `evenMoneyH`. */
  boxH: number;
  evenMoneyH?: number;
}

/** Where a bet's chip sits, and the area that takes clicks for it. */
export interface Shape {
  spot: BetSpot;
  hit: Rect;
  cx: number;
  cy: number;
}

export interface Layout {
  size: LayoutSize;
  width: number;
  height: number;
  /** The number grid: 12 columns of 3, starting right of the zero box. */
  grid: Rect;
  /** SVG points of the zero box, pointed on the left. */
  zeroPoints: string;
  cellOf(n: number): Rect;
  /** Boxes for the outside bets, by spot id. */
  outside: ReadonlyMap<string, Rect>;
  /** Every bet, in Tab order: 0–36, then outside bets, then line bets. */
  shapes: readonly Shape[];
  shapeById: ReadonlyMap<string, Shape>;
}

/** The even-money boxes, left to right. */
const EVEN_MONEY = ["low", "even", "red", "black", "odd", "high"];

/** Single numbers and outside bets can be reached with Tab; line bets can't. */
export const inKeyboardOrder = (spot: BetSpot): boolean =>
  spot.kind === "straight" || !spot.at;

export function makeLayout(size: LayoutSize): Layout {
  const { cellW: W, cellH: H, zeroW, columnW, boxH } = size;
  const evenMoneyH = size.evenMoneyH ?? boxH;
  const grid = { x: zeroW, y: 0, w: COLS * W, h: ROWS * H };
  /** Half-width of the strip along a line that counts as a bet on that line. */
  const edge = 0.15 * Math.min(W, H);

  const cellOf = (n: number): Rect => {
    const col = Math.ceil(n / 3) - 1;
    const row = 3 * col + 3 - n;
    return { x: grid.x + col * W, y: row * H, w: W, h: H };
  };

  const outside = new Map<string, Rect>();
  // Column 1 (1, 4 … 34) is the bottom row.
  [3, 2, 1].forEach((c, row) =>
    outside.set(`column-${c}`, {
      x: grid.x + grid.w,
      y: row * H,
      w: columnW,
      h: H,
    })
  );
  for (let d = 1; d <= 3; d++) {
    outside.set(`dozen-${d}`, {
      x: grid.x + (d - 1) * 4 * W,
      y: grid.h,
      w: 4 * W,
      h: boxH,
    });
  }
  EVEN_MONEY.forEach((id, i) =>
    outside.set(id, {
      x: grid.x + i * 2 * W,
      y: grid.h + boxH,
      w: 2 * W,
      h: evenMoneyH,
    })
  );

  const shapeOf = (spot: BetSpot): Shape => {
    const box = outside.get(spot.id);
    if (box) {
      // The dozens' top edge belongs to the streets and six lines above it.
      const top = spot.kind === "dozen" ? edge : 0;
      const hit = { x: box.x, y: box.y + top, w: box.w, h: box.h - top };
      return { spot, hit, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
    }
    const { u, v } = spot.at!;
    if (u < 0) {
      // The zero box.
      const hit = { x: 4, y: edge, w: zeroW - 4 - edge, h: grid.h - 2 * edge };
      return { spot, hit, cx: zeroW / 2, cy: grid.h / 2 };
    }
    const cx = grid.x + (u * W) / 2;
    const cy = (v * H) / 2;
    // Odd half-cells are a cell's middle, even ones a line between cells.
    const w = u % 2 ? W - 2 * edge : 2 * edge;
    const h = v % 2 ? H - 2 * edge : 2 * edge;
    return { spot, hit: { x: cx - w / 2, y: cy - h / 2, w, h }, cx, cy };
  };

  // Click areas don't overlap, so the order only matters for Tab.
  const tabRank = (spot: BetSpot): number =>
    spot.kind === "straight"
      ? spot.numbers[0]!
      : inKeyboardOrder(spot)
        ? 37
        : 38;
  const shapes = [...SPOTS]
    .sort((a, b) => tabRank(a) - tabRank(b))
    .map(shapeOf);

  const zeroPoints = [
    [grid.x, 0],
    [zeroW * 0.42, 0],
    [0, grid.h / 2],
    [zeroW * 0.42, grid.h],
    [grid.x, grid.h],
  ]
    .map((point) => point.join(","))
    .join(" ");

  return {
    size,
    width: grid.x + grid.w + columnW,
    height: grid.h + boxH + evenMoneyH,
    grid,
    zeroPoints,
    cellOf,
    outside,
    shapes,
    shapeById: new Map(shapes.map((shape) => [shape.spot.id, shape])),
  };
}
