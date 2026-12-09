// Sprint Royale's game mathematics, as slots-demo has them: TEMPORARY DEMO
// VALUES, not official game mathematics or certified odds. One chip is one
// cent of the original's credits, so every amount and rounding is the same.
import type { PayingSymbol, SymbolId } from "./symbols";

export type Payline = {
  id: "top" | "middle" | "bottom";
  rows: readonly [number, number, number, number, number];
};

export const RULES = {
  minimumBet: 100,
  // Numeric safety ceiling: the largest 50× grid award must stay a safe
  // integer. Funding is checked separately against the balance.
  maximumBet: Math.floor(Number.MAX_SAFE_INTEGER / 50),
  initialBet: 200,
  betLevels: [100, 200, 500, 1_000, 2_000, 5_000, 10_000] as readonly number[],
  bigWinBetMultiple: 10,
  bonusSymbols: 3,
  scatterSymbols: 3,
  freeSpinCount: 10,
  freeSpinRetriggerCount: 5,
  /** Free Spins one feature can award in all, the first ones included. */
  maxFreeSpinsPerFeature: 50,
} as const;

/** Relative draw weights; their sum (94) is the RNG's range. */
export const SYMBOL_WEIGHTS: Readonly<Record<SymbolId, number>> = {
  trophy: 5,
  stopwatch: 7,
  medal: 8,
  shoes: 10,
  bottle: 14,
  bib: 14,
  cap: 15,
  "energy-drink": 13,
  wild: 4,
  scatter: 2,
  bonus: 2,
};

export const PAYLINES: readonly Payline[] = [
  { id: "top", rows: [0, 0, 0, 0, 0] },
  { id: "middle", rows: [1, 1, 1, 1, 1] },
  { id: "bottom", rows: [2, 2, 2, 2, 2] },
];

/**
 * Multipliers of the LINE BET (Total Bet / three lines). Each line's award is
 * rounded to whole chips; the Line Bet is never rounded first. Only the
 * highest eligible award per line pays, Wild's own included. Scatter and
 * Bonus never pay lines. Line awards add up.
 */
export const PAYTABLE: Readonly<
  Record<PayingSymbol, Readonly<Record<3 | 4 | 5, number>>>
> = {
  trophy: { 3: 2, 4: 5, 5: 10 },
  stopwatch: { 3: 1.5, 4: 4, 5: 8 },
  medal: { 3: 1, 4: 3, 5: 6 },
  shoes: { 3: 1, 4: 2, 5: 5 },
  bottle: { 3: 0.5, 4: 1, 5: 3 },
  bib: { 3: 0.5, 4: 1, 5: 3 },
  cap: { 3: 0.5, 4: 1, 5: 2 },
  "energy-drink": { 3: 0.5, 4: 1, 5: 2 },
  wild: { 3: 5, 4: 15, 5: 50 },
};

/** The paytable's tiers; they don't change weights. */
export const PAYOUT_GROUPS = [
  { id: "high", symbols: ["trophy", "stopwatch"] },
  { id: "mid", symbols: ["medal", "shoes"] },
  { id: "low", symbols: ["bottle", "bib", "cap", "energy-drink"] },
  { id: "wild", symbols: ["wild"] },
] as const satisfies readonly {
  id: string;
  symbols: readonly PayingSymbol[];
}[];

/** Sprint Finish: pick three of five hidden flags, each a Line Bet multiple. */
export const BONUS = {
  rewards: [1, 2, 3, 4, 5] as const,
  selections: 3,
} as const;

/** The grid shown before the first spin. */
export const OPENING_REELS: readonly (readonly SymbolId[])[] = [
  ["trophy", "shoes", "cap"],
  ["stopwatch", "wild", "energy-drink"],
  ["bottle", "medal", "medal"],
  ["bib", "shoes", "stopwatch"],
  ["scatter", "bonus", "shoes"],
];
