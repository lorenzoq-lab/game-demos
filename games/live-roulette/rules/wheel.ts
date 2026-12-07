// European roulette, pure: the single-zero wheel, every bet the layout offers,
// and what each pays. Ported from roulette-demo's engine.ts; the bets' names
// are the panel's wording (i18n), so a spot here carries only its kind and
// numbers.

/** Pockets in wheel order, clockwise from 0. */
export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

export const POCKETS = WHEEL_ORDER.length;

export const RED_NUMBERS: ReadonlySet<number> = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export type PocketColor = "red" | "black" | "green";

export function pocketColor(n: number): PocketColor {
  if (n === 0) return "green";
  return RED_NUMBERS.has(n) ? "red" : "black";
}

export type BetKind =
  | "straight"
  | "split"
  | "street"
  | "trio"
  | "corner"
  | "first-four"
  | "six-line"
  | "column"
  | "dozen"
  | "red"
  | "black"
  | "odd"
  | "even"
  | "low"
  | "high";

/** What each kind of bet pays, to one. A winning bet also gets its stake back. */
export const PAYS: Readonly<Record<BetKind, number>> = {
  straight: 35,
  split: 17,
  street: 11,
  trio: 11,
  corner: 8,
  "first-four": 8,
  "six-line": 5,
  column: 2,
  dozen: 2,
  red: 1,
  black: 1,
  odd: 1,
  even: 1,
  low: 1,
  high: 1,
};

export interface BetSpot {
  /** e.g. split-17-20, column-1, red: the `spot` of a bet action. */
  id: string;
  kind: BetKind;
  /** The numbers it covers, ascending. */
  numbers: readonly number[];
  /** Columns and dozens: which one, 1 to 3. */
  index?: number;
  /**
   * Inside bets only: where the chip sits on the number grid, in half-cells.
   * Grid cell (col, row) is centred on (2·col + 1, 2·row + 1). Row 0 is the
   * top row (3, 6 … 36), row 2 the bottom (1, 4 … 34), and the zero box is
   * centred on (-1, 3). Even values fall on the lines between cells.
   */
  at?: { u: number; v: number };
}

export const COLS = 12;
export const ROWS = 3;

/** The number in grid cell (col, row): 3, 6 … 36 along the top row. */
export const numberAt = (col: number, row: number): number => 3 * col + 3 - row;

const range = (from: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => from + i);

function buildSpots(): BetSpot[] {
  const spots: BetSpot[] = [];
  const inside = (kind: BetKind, numbers: number[], u: number, v: number) => {
    const sorted = [...numbers].sort((a, b) => a - b);
    spots.push({
      id: `${kind}-${sorted.join("-")}`,
      kind,
      numbers: sorted,
      at: { u, v },
    });
  };

  inside("straight", [0], -1, 3);
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      inside("straight", [numberAt(col, row)], 2 * col + 1, 2 * row + 1);
    }
  }

  // Splits: side by side along a row, one above the other, and with zero.
  for (let col = 0; col < COLS - 1; col++) {
    for (let row = 0; row < ROWS; row++) {
      const pair = [numberAt(col, row), numberAt(col + 1, row)];
      inside("split", pair, 2 * col + 2, 2 * row + 1);
    }
  }
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS - 1; row++) {
      const pair = [numberAt(col, row), numberAt(col, row + 1)];
      inside("split", pair, 2 * col + 1, 2 * row + 2);
    }
  }
  for (let row = 0; row < ROWS; row++) {
    inside("split", [0, numberAt(0, row)], 0, 2 * row + 1);
  }

  for (let col = 0; col < COLS - 1; col++) {
    for (let row = 0; row < ROWS - 1; row++) {
      const four = [
        numberAt(col, row),
        numberAt(col, row + 1),
        numberAt(col + 1, row),
        numberAt(col + 1, row + 1),
      ];
      inside("corner", four, 2 * col + 2, 2 * row + 2);
    }
  }

  inside("trio", [0, 2, 3], 0, 2);
  inside("trio", [0, 1, 2], 0, 4);
  inside("first-four", [0, 1, 2, 3], 0, 6);

  // Streets and six lines sit on the bottom edge of the grid.
  for (let col = 0; col < COLS; col++) {
    const n = 3 * col + 1;
    inside("street", range(n, 3), 2 * col + 1, 6);
    if (col < COLS - 1) inside("six-line", range(n, 6), 2 * col + 2, 6);
  }

  const outside = (
    id: string,
    kind: BetKind,
    test: (n: number) => boolean,
    index?: number
  ) =>
    spots.push({
      id,
      kind,
      numbers: range(1, 36).filter(test),
      ...(index ? { index } : {}),
    });

  // Column 1 is the bottom row of the grid (1, 4 … 34).
  for (let c = 1; c <= 3; c++) {
    outside(`column-${c}`, "column", (n) => n % 3 === c % 3, c);
  }
  for (let d = 1; d <= 3; d++) {
    outside(`dozen-${d}`, "dozen", (n) => Math.ceil(n / 12) === d, d);
  }
  outside("low", "low", (n) => n <= 18);
  outside("even", "even", (n) => n % 2 === 0);
  outside("red", "red", (n) => RED_NUMBERS.has(n));
  outside("black", "black", (n) => !RED_NUMBERS.has(n));
  outside("odd", "odd", (n) => n % 2 === 1);
  outside("high", "high", (n) => n >= 19);
  return spots;
}

/** Every bet on the layout. Zero loses all outside bets. */
export const SPOTS: readonly BetSpot[] = buildSpots();
export const SPOT_BY_ID: ReadonlyMap<string, BetSpot> = new Map(
  SPOTS.map((spot) => [spot.id, spot])
);

/** Chips on each spot, by spot id. */
export type Bets = Readonly<Record<string, number>>;

export const totalStake = (bets: Bets): number =>
  Object.values(bets).reduce((sum, amount) => sum + amount, 0);

/** What comes back to the player (winnings plus winning stakes), and which spots won. */
export function settle(
  bets: Bets,
  result: number
): { returned: number; winners: string[] } {
  let returned = 0;
  const winners: string[] = [];
  for (const [id, amount] of Object.entries(bets)) {
    const spot = SPOT_BY_ID.get(id);
    if (!spot || amount <= 0 || !spot.numbers.includes(result)) continue;
    returned += amount * (PAYS[spot.kind] + 1);
    winners.push(id);
  }
  return { returned, winners };
}
