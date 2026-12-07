/** Source of randomness, injected so tests can be deterministic. */
export interface Rng {
  /** Uniform integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
}

/**
 * Deterministic RNG (mulberry32) for tests and simulations only.
 * Never use this to deal real rounds: the game server injects a
 * cryptographic RNG instead.
 */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    int(maxExclusive: number): number {
      return Math.floor(next() * maxExclusive);
    },
  };
}
