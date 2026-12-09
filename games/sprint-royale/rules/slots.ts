// The slot's pure mathematics, ported from slots-demo's engines: the weighted
// 5×3 draw, the line evaluation, bet levels and the Sprint Finish board. The
// randomness is the server's RNG; amounts are whole chips.
import type { Rng } from "@casino/sdk";
import {
  BONUS,
  PAYLINES,
  PAYTABLE,
  RULES,
  SYMBOL_WEIGHTS,
  type Payline,
} from "./config";
import type { PayingSymbol, SymbolId } from "./symbols";

export type ReelColumn = readonly [SymbolId, SymbolId, SymbolId];
export type ReelResult = readonly [
  ReelColumn,
  ReelColumn,
  ReelColumn,
  ReelColumn,
  ReelColumn,
];
export type Cell = { reel: number; row: number };

/** What a result shows, in priority order: Bonus, Free Spins, Big Win, Win. */
export const PRESENTATION_IDS = [
  "base",
  "winning",
  "big-win",
  "bonus",
  "free-spins",
] as const;
export type PresentationId = (typeof PRESENTATION_IDS)[number];

export type LineWin = {
  lineId: Payline["id"];
  symbol: PayingSymbol;
  count: number;
  amount: number;
  cells: readonly Cell[];
};

export type Outcome = {
  wins: readonly LineWin[];
  highlights: readonly Cell[];
  totalWin: number;
  presentationId: PresentationId;
  bonusActivated: boolean;
  freeSpinsActivated: boolean;
  freeSpinCount: number;
};

const WEIGHTS = Object.entries(SYMBOL_WEIGHTS) as [SymbolId, number][];
const TOTAL_WEIGHT = WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);

/** One weighted symbol for a draw in [0, TOTAL_WEIGHT). */
export function symbolAt(draw: number): SymbolId {
  let cursor = draw;
  for (const [id, weight] of WEIGHTS) {
    cursor -= weight;
    if (cursor < 0) return id;
  }
  throw new Error("draw out of range");
}

/** Fifteen weighted draws, reel by reel and top to bottom. */
export function drawResult(rng: Rng): ReelResult {
  const column = (): ReelColumn => [
    symbolAt(rng.int(TOTAL_WEIGHT)),
    symbolAt(rng.int(TOTAL_WEIGHT)),
    symbolAt(rng.int(TOTAL_WEIGHT)),
  ];
  return [column(), column(), column(), column(), column()];
}

export const isValidBet = (bet: number): boolean =>
  Number.isSafeInteger(bet) &&
  bet >= RULES.minimumBet &&
  bet <= RULES.maximumBet;

export const canSpin = (balance: number, bet: number): boolean =>
  Number.isSafeInteger(balance) &&
  balance >= 0 &&
  isValidBet(bet) &&
  balance >= bet;

/** The next bet level up or down; a bet between levels steps to the nearest. */
export function changeBet(bet: number, direction: -1 | 1): number {
  const levels = RULES.betLevels;
  const highest = levels[levels.length - 1]!;
  const step = highest - levels[levels.length - 2]!;
  if (direction > 0)
    return Math.min(
      RULES.maximumBet,
      levels.find((level) => level > bet) ?? bet + step
    );
  if (bet > highest) return Math.max(highest, bet - step);
  return [...levels].reverse().find((level) => level < bet) ?? RULES.minimumBet;
}

/** One line's award: the Line Bet multiple, rounded once to whole chips. */
export const lineAward = (bet: number, multiplier: number): number =>
  Math.round((bet * multiplier) / PAYLINES.length);

export function evaluateWins(
  reels: ReelResult,
  bet: number,
  paylines: readonly Payline[] = PAYLINES
): Outcome {
  if (!isValidBet(bet)) throw new Error("invalid bet");
  const wins: LineWin[] = [];
  const seen = new Set<string>();
  for (const line of paylines) {
    if (line.rows.some((row) => !Number.isInteger(row) || row < 0 || row > 2))
      throw new Error("invalid payline row");
    const signature = line.rows.join(",");
    if (seen.has(signature)) continue;
    seen.add(signature);
    let best: LineWin | undefined;
    for (const symbol of Object.keys(PAYTABLE) as PayingSymbol[]) {
      let count = 0;
      for (let reel = 0; reel < 5; reel += 1) {
        const actual = reels[reel]![line.rows[reel]!];
        if (actual !== symbol && actual !== "wild") break;
        count += 1;
      }
      if (count < 3) continue;
      const amount = lineAward(bet, PAYTABLE[symbol][count as 3 | 4 | 5]);
      if (!best || amount > best.amount)
        best = {
          lineId: line.id,
          symbol,
          count,
          amount,
          cells: line.rows.slice(0, count).map((row, reel) => ({ reel, row })),
        };
    }
    if (best) wins.push(best);
  }
  const cells = new Map(
    wins.flatMap((win) =>
      win.cells.map((cell) => [`${cell.reel}:${cell.row}`, cell] as const)
    )
  );
  const totalWin = wins.reduce((sum, win) => sum + win.amount, 0);
  const count = (id: SymbolId) =>
    reels.flat().filter((symbol) => symbol === id).length;
  const bonusActivated = count("bonus") >= RULES.bonusSymbols;
  const freeSpinsActivated = count("scatter") >= RULES.scatterSymbols;
  // Presentation priority only: every line award is still paid.
  const presentationId: PresentationId = bonusActivated
    ? "bonus"
    : freeSpinsActivated
      ? "free-spins"
      : lineWinPresentation(totalWin, bet);
  return {
    wins,
    highlights: [...cells.values()],
    totalWin,
    presentationId,
    bonusActivated,
    freeSpinsActivated,
    freeSpinCount: freeSpinsActivated ? RULES.freeSpinCount : 0,
  };
}

/** The presentation the line wins alone call for: Big Win, a win, or none. */
export function lineWinPresentation(
  totalWin: number,
  bet: number
): PresentationId {
  if (totalWin >= bet * RULES.bigWinBetMultiple) return "big-win";
  return totalWin > 0 ? "winning" : "base";
}

export type BonusBoard = readonly [number, number, number, number, number];

/** The reward flags in shuffled order (Fisher–Yates, four draws). */
export function shuffleBonusBoard(rng: Rng): BonusBoard {
  const board: [number, number, number, number, number] = [...BONUS.rewards];
  for (let index = board.length - 1; index > 0; index -= 1) {
    const target = rng.int(index + 1);
    [board[index], board[target]] = [board[target]!, board[index]!];
  }
  return board;
}

/** A flag's award: its multiple of the locked Line Bet, rounded once. */
export const bonusAward = (totalBet: number, multiplier: number): number =>
  lineAward(totalBet, multiplier);
