// The three cards and who beats whom. Ported unchanged from the prototype's
// packages/game-core/src/rules.ts and rng.ts.
import type { Rng } from "@casino/sdk";

export const CARDS = ["rock", "paper", "scissors"] as const;
export type Card = (typeof CARDS)[number];

const BEATS: Readonly<Record<Card, Card>> = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper",
};

/** True when `a` beats `b`. */
export const beats = (a: Card, b: Card): boolean => BEATS[a] === b;

export type RoundOutcome = "p1" | "p2" | "tie";

/** Standard rock paper scissors: the seat that wins the round, or a tie. */
export function resolveCards(p1: Card, p2: Card): RoundOutcome {
  if (p1 === p2) return "tie";
  return beats(p1, p2) ? "p1" : "p2";
}

export const isCard = (value: unknown): value is Card =>
  (CARDS as readonly unknown[]).includes(value);

/** A card drawn uniformly: the timeout's random pick, and the AI's. */
export const randomCard = (rng: Rng): Card => CARDS[rng.int(CARDS.length)]!;
