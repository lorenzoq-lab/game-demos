// Deterministic randomness for the rules' tests, from the prototype's
// packages/game-core/src/rng.ts: returns the given values in order, cycling.
import type { Rng } from "@casino/sdk";

export type { Rng };

export function sequenceRng(values: readonly number[]): Rng {
  if (values.length === 0)
    throw new Error("sequenceRng needs at least one value");
  let i = 0;
  return {
    int(maxExclusive) {
      const v = values[i++ % values.length]!;
      return ((v % maxExclusive) + maxExclusive) % maxExclusive;
    },
  };
}
