// Test helpers: scripted randomness that draws a chosen grid, and grids built
// row by row, as slots-demo's tests build them. Used by tests only.
import type { Rng } from "@casino/sdk";
import { SYMBOL_WEIGHTS } from "./config";
import type { ReelResult } from "./slots";
import type { SymbolId } from "./symbols";

/** The draw that lands on `id`: the start of its weight interval. */
export function drawFor(id: SymbolId): number {
  let cursor = 0;
  for (const [symbol, weight] of Object.entries(SYMBOL_WEIGHTS)) {
    if (symbol === id) return cursor;
    cursor += weight;
  }
  throw new Error(`unknown symbol ${id}`);
}

/** Five reels from three rows of five symbols. */
export const matrix = (rows: readonly (readonly SymbolId[])[]): ReelResult =>
  Array.from({ length: 5 }, (_, reel) =>
    rows.map((row) => row[reel]!)
  ) as unknown as ReelResult;

/**
 * An RNG that draws `grids` in turn (fifteen draws each), then the losing
 * opening grid; any other range (the bonus board's shuffle) gets `other`.
 */
export function scripted(
  grids: readonly ReelResult[],
  fallback: ReelResult,
  other: () => number = () => 0
): Rng & { draws: () => number; others: () => number } {
  let draws = 0;
  let others = 0;
  return {
    int(max: number) {
      if (max !== 94) {
        others += 1;
        return other() % max;
      }
      const grid = grids[Math.floor(draws / 15)] ?? fallback;
      const index = draws % 15;
      draws += 1;
      return drawFor(grid[Math.floor(index / 3)]![index % 3]!);
    },
    draws: () => draws,
    others: () => others,
  };
}
