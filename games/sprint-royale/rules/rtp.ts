// Sprint Royale's return to player, worked out exactly from the rules: no
// sampling. Every cell is an independent weighted draw, so:
//   - a payline's award depends only on its five cells: enumerated, stopping
//     as soon as no symbol's run from reel one can grow;
//   - Free Spins and Sprint Finish start on counts over all fifteen cells
//     (binomial), and expectations add whatever the overlap between them;
//   - each Free Spin is worth a paid spin's lines and Sprint Finish chance at
//     the locked bet; a feature awards F, each retrigger (chance q per spin)
//     adds R, and no feature awards more than the cap C in all, so the Free
//     Spins it plays on average are worked out over every number of
//     retriggers (F / (1 − R·q) with no cap);
//   - each Sprint Finish flag is equally likely to be any reward, so picks
//     are worth (picks / flags) × the rewards' sum.
// The maths take their parameters (SlotMaths) so that the levers can be
// priced; at CURRENT they are the game's, and rtp.test.ts holds the line
// evaluation to slots.ts's and the whole to a simulation of the engine.
import { BONUS, PAYLINES, PAYTABLE, RULES, SYMBOL_WEIGHTS } from "./config";
import { lineAward } from "./slots";
import { SYMBOL_IDS, type PayingSymbol, type SymbolId } from "./symbols";

export interface SlotMaths {
  weights: Readonly<Record<SymbolId, number>>;
  paytable: Readonly<Record<PayingSymbol, Readonly<Record<3 | 4 | 5, number>>>>;
  freeSpinCount: number;
  retriggerCount: number;
  /** Free Spins one feature can award in all; Infinity for no cap. */
  maxFreeSpins: number;
  scatterSymbols: number;
  bonusSymbols: number;
  bonusRewards: readonly number[];
  bonusSelections: number;
}

export const CURRENT: SlotMaths = {
  weights: SYMBOL_WEIGHTS,
  paytable: PAYTABLE,
  freeSpinCount: RULES.freeSpinCount,
  retriggerCount: RULES.freeSpinRetriggerCount,
  maxFreeSpins: RULES.maxFreeSpinsPerFeature,
  scatterSymbols: RULES.scatterSymbols,
  bonusSymbols: RULES.bonusSymbols,
  bonusRewards: BONUS.rewards,
  bonusSelections: BONUS.selections,
};

export const REELS = 5;
export const CELLS = REELS * 3;
const LINES = PAYLINES.length;

/**
 * A line's award as a Line Bet multiple, 0 for none: the best of each paying
 * symbol's run from reel one, Wild standing in for it (Wild's own run too).
 */
export function lineMultiplier(
  line: readonly SymbolId[],
  paytable: SlotMaths["paytable"]
): number {
  let best = 0;
  for (const symbol of Object.keys(paytable) as PayingSymbol[]) {
    let run = 0;
    while (
      run < Math.min(line.length, REELS) &&
      (line[run] === symbol || line[run] === "wild")
    )
      run += 1;
    if (run >= 3) best = Math.max(best, paytable[symbol][run as 3 | 4 | 5]);
  }
  return best;
}

/** The chance of each Line Bet multiple on one payline (0 for no win). */
export function lineDistribution(maths: SlotMaths): Map<number, number> {
  const total = SYMBOL_IDS.reduce((sum, id) => sum + maths.weights[id], 0);
  const paying = Object.keys(maths.paytable) as PayingSymbol[];
  const chances = new Map<number, number>();
  const walk = (prefix: SymbolId[], p: number): void => {
    const growing =
      prefix.length < REELS &&
      paying.some((s) => prefix.every((id) => id === s || id === "wild"));
    if (!growing) {
      const multiple = lineMultiplier(prefix, maths.paytable);
      chances.set(multiple, (chances.get(multiple) ?? 0) + p);
      return;
    }
    for (const id of SYMBOL_IDS) {
      const weight = maths.weights[id];
      if (weight > 0) walk([...prefix, id], (p * weight) / total);
    }
  };
  walk([], 1);
  return chances;
}

/** The chance of at least `k` of `n` independent cells, each with chance `p`. */
export function atLeast(k: number, n: number, p: number): number {
  let below = 0;
  let ways = 1;
  for (let i = 0; i < k; i += 1) {
    below += ways * p ** i * (1 - p) ** (n - i);
    ways = (ways * (n - i)) / (i + 1);
  }
  return Math.max(0, 1 - below);
}

/**
 * The Free Spins a feature plays on average: it awards `first`, each spin
 * retriggers with chance `q` for `more` (no more than `cap` awarded in all),
 * and every Free Spin awarded is played.
 */
export function freeSpinsPerFeature(
  first: number,
  more: number,
  cap: number,
  q: number
): number {
  if (!Number.isFinite(cap)) {
    const growth = more * q;
    return growth < 1 ? first / (1 - growth) : Infinity;
  }
  const start = Math.min(first, cap);
  // after[a]: the spins played in the end, with a awarded and p + 1 played;
  // worked back from p = cap − 1 (all played) to p = 0.
  let after = Array.from({ length: cap + 1 }, (_, a) => a);
  for (let p = cap - 1; p >= 0; p -= 1) {
    const now = after.slice();
    for (let a = p + 1; a <= cap; a += 1) {
      const added = Math.min(more, cap - a);
      now[a] = q * after[a + added]! + (1 - q) * after[a]!;
    }
    after = now;
  }
  return after[start]!;
}

export interface SlotReturn {
  /** The Total Bet the amounts are rounded at, or null for none. */
  bet: number | null;
  /** Each part, as a share of the paid spin's Total Bet. */
  lines: number;
  bonus: number;
  freeSpins: number;
  total: number;
  /** The chance a spin pays at least one line. */
  lineHit: number;
  /** The chances, per spin, of a Free Spins feature (or retrigger) and a Sprint Finish. */
  freeSpinsChance: number;
  bonusChance: number;
  /** Free Spins a feature plays on average, retriggers included. */
  freeSpinsPerFeature: number;
  /** One Sprint Finish's worth, as a share of the Total Bet. */
  bonusWorth: number;
}

/**
 * The return of a paid spin and everything it starts. With a `bet`, each
 * award is rounded to whole chips as the game pays it; without, the maths
 * before rounding.
 */
export function slotReturn(maths: SlotMaths, bet?: number): SlotReturn {
  const share = (multiple: number): number =>
    bet === undefined ? multiple / LINES : lineAward(bet, multiple) / bet;
  const total = SYMBOL_IDS.reduce((sum, id) => sum + maths.weights[id], 0);
  let perLine = 0;
  let lineWin = 0;
  for (const [multiple, p] of lineDistribution(maths)) {
    perLine += p * share(multiple);
    if (multiple > 0) lineWin += p;
  }
  const lines = LINES * perLine;
  const freeSpinsChance = atLeast(
    maths.scatterSymbols,
    CELLS,
    maths.weights.scatter / total
  );
  const bonusChance = atLeast(
    maths.bonusSymbols,
    CELLS,
    maths.weights.bonus / total
  );
  const bonusWorth =
    (Math.min(maths.bonusSelections, maths.bonusRewards.length) /
      maths.bonusRewards.length) *
    maths.bonusRewards.reduce((sum, reward) => sum + share(reward), 0);
  const spin = lines + bonusChance * bonusWorth;
  const perFeature = freeSpinsPerFeature(
    maths.freeSpinCount,
    maths.retriggerCount,
    maths.maxFreeSpins,
    freeSpinsChance
  );
  const freeSpins = freeSpinsChance * perFeature * spin;
  return {
    bet: bet ?? null,
    lines,
    bonus: bonusChance * bonusWorth,
    freeSpins,
    total: spin + freeSpins,
    lineHit: 1 - (1 - lineWin) ** LINES,
    freeSpinsChance,
    bonusChance,
    freeSpinsPerFeature: perFeature,
    bonusWorth,
  };
}
