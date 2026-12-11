// One match between two seats: a pure, deterministic state machine, ported
// from the prototype's packages/game-core/src/match.ts with its rules
// unchanged but for the held reveal (lockedMs, below). The table (engine.ts)
// feeds it events and reads its effects.
//
//   step(state, event, rng) -> { ok: true, state, effects } | { ok: false, state, reason }
//
// No clock of its own (time arrives as `now`), no randomness of its own (the
// timeout's random card comes from the rng passed in), never mutates its input.
//
// Round timeline:
//   opensAt ---- roundMs ----> deadline -- graceMs --> resolveAt
//   picks are accepted from opensAt until resolveAt; at resolveAt anyone not
//   locked in gets a random card. Once both are locked in, the round resolves
//   lockedMs later (resolveAt moves up to then), or at its own resolveAt if
//   that comes sooner. (Changed from the prototype, which resolved at once:
//   Bato Bato Pick holds the reveal a moment, so it doesn't snap.)
import type { Rng } from "@casino/sdk";
import { randomCard, resolveCards, type Card } from "./cards";

// ── Rules ────────────────────────────────────────────────────────────────

export const HEARTS_MIN = 3;
export const HEARTS_MAX = 5;
export const HEARTS_DEFAULT = 3;
/** How long a player has to pick a card. */
export const ROUND_MS = 10_000;
/** Extra time past the deadline, for network latency. */
export const ROUND_GRACE_MS = 250;
/** Consecutive auto-picked (random) cards that forfeit the match. */
export const AFK_AUTO_PICK_LIMIT = 3;
/** Pause before round 1 opens (the "match found" moment). */
export const MATCH_INTRO_MS = 1_500;
/** Pause after a round resolves, so players see the reveal. */
export const ROUND_REVEAL_MS = 2_000;
/**
 * Pause between the second player locking in and the reveal, so a pick made
 * after the other's doesn't reveal both cards in the same instant.
 */
export const ROUND_LOCKED_MS = 1_000;

// ── Seats ────────────────────────────────────────────────────────────────

export type Seat = "p1" | "p2";
export const SEATS: readonly Seat[] = ["p1", "p2"];
export const otherSeat = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

export interface Pair<T> {
  readonly p1: T;
  readonly p2: T;
}
const pair = <T>(p1: T, p2: T): Pair<T> => ({ p1, p2 });
const mapPair = <T, U>(p: Pair<T>, fn: (value: T, seat: Seat) => U): Pair<U> =>
  pair(fn(p.p1, "p1"), fn(p.p2, "p2"));

// ── Config ───────────────────────────────────────────────────────────────

export interface MatchConfig {
  readonly hearts: number;
  readonly roundMs: number;
  readonly graceMs: number;
  readonly introMs: number;
  readonly revealMs: number;
  /** From both locked in to the reveal (0: at once). */
  readonly lockedMs: number;
  /** Consecutive auto-picks that forfeit the match. */
  readonly afkLimit: number;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  hearts: HEARTS_DEFAULT,
  roundMs: ROUND_MS,
  graceMs: ROUND_GRACE_MS,
  introMs: MATCH_INTRO_MS,
  revealMs: ROUND_REVEAL_MS,
  lockedMs: ROUND_LOCKED_MS,
  afkLimit: AFK_AUTO_PICK_LIMIT,
};

export function createMatchConfig(
  overrides: Partial<MatchConfig> = {}
): MatchConfig {
  const config = { ...DEFAULT_MATCH_CONFIG, ...overrides };
  const intIn = (
    name: keyof MatchConfig,
    min: number,
    max = Number.MAX_SAFE_INTEGER
  ) => {
    const v = config[name];
    if (!Number.isInteger(v) || v < min || v > max) {
      throw new RangeError(
        `${name} must be an integer in [${min}, ${max}], got ${v}`
      );
    }
  };
  intIn("hearts", HEARTS_MIN, HEARTS_MAX);
  intIn("roundMs", 1);
  intIn("graceMs", 0);
  intIn("introMs", 0);
  intIn("revealMs", 0);
  intIn("lockedMs", 0);
  intIn("afkLimit", 1);
  return config;
}

// ── State ────────────────────────────────────────────────────────────────

export interface RoundState {
  readonly number: number;
  readonly opensAt: number;
  readonly deadline: number;
  /**
   * When the round resolves: deadline + grace, or once both have locked in,
   * lockedMs after the second pick if that is sooner.
   */
  readonly resolveAt: number;
  readonly picks: Pair<Card | null>;
}

export type EndReason = "hearts" | "forfeit_afk";

/** The round just resolved, for the reveal. */
export interface ResolvedRound {
  readonly round: number;
  readonly cards: Pair<Card>;
  /** True where the card was picked at random because that player timed out. */
  readonly autoPicked: Pair<boolean>;
  /** null = tie */
  readonly loser: Seat | null;
}

interface Common {
  readonly config: MatchConfig;
}
interface Live extends Common {
  readonly hearts: Pair<number>;
  /** Consecutive rounds each seat had its card auto-picked. */
  readonly afkStreak: Pair<number>;
  readonly lastRound: ResolvedRound | null;
}

export type MatchState =
  | (Common & { readonly phase: "ready" })
  | (Live & { readonly phase: "in_round"; readonly round: RoundState })
  | (Live & {
      readonly phase: "ended";
      readonly roundsPlayed: number;
      /** null only when both players forfeited in the same round (a refund). */
      readonly winner: Seat | null;
      readonly reason: EndReason;
    });

export function createMatch(
  config: MatchConfig = DEFAULT_MATCH_CONFIG
): MatchState {
  return { phase: "ready", config: createMatchConfig(config) };
}

// ── Events & effects ─────────────────────────────────────────────────────

export type MatchEvent =
  | { readonly type: "start"; readonly now: number }
  | {
      readonly type: "pick";
      readonly seat: Seat;
      readonly round: number;
      readonly card: Card;
      readonly now: number;
    }
  /** Due at `resolveAt`. */
  | { readonly type: "deadline"; readonly round: number; readonly now: number };

export type MatchEffect =
  | {
      readonly type: "round_started";
      readonly round: number;
      readonly opensAt: number;
      readonly deadline: number;
      readonly resolveAt: number;
      readonly hearts: Pair<number>;
    }
  | {
      readonly type: "pick_locked";
      readonly round: number;
      readonly seat: Seat;
    }
  | ({
      readonly type: "round_resolved";
      readonly hearts: Pair<number>;
    } & ResolvedRound)
  | {
      readonly type: "match_ended";
      readonly winner: Seat | null;
      readonly reason: EndReason;
      readonly hearts: Pair<number>;
      readonly rounds: number;
    };

export type RejectReason =
  | "not_started"
  | "already_started"
  | "match_over"
  | "wrong_round"
  | "already_picked"
  | "not_open"
  | "too_late"
  | "too_early";

export type StepResult =
  | {
      readonly ok: true;
      readonly state: MatchState;
      readonly effects: readonly MatchEffect[];
    }
  | {
      readonly ok: false;
      readonly state: MatchState;
      readonly reason: RejectReason;
    };

// ── Reducer ──────────────────────────────────────────────────────────────

const reject = (state: MatchState, reason: RejectReason): StepResult => ({
  ok: false,
  state,
  reason,
});

export function step(
  state: MatchState,
  event: MatchEvent,
  rng: Rng
): StepResult {
  if (event.type === "start") {
    if (state.phase !== "ready") return reject(state, "already_started");
    const { hearts } = state.config;
    return openRound(
      {
        config: state.config,
        hearts: pair(hearts, hearts),
        afkStreak: pair(0, 0),
        lastRound: null,
      },
      1,
      event.now + state.config.introMs,
      []
    );
  }

  if (state.phase === "ready") return reject(state, "not_started");
  if (state.phase === "ended") return reject(state, "match_over");
  const { round } = state;
  if (event.round !== round.number) return reject(state, "wrong_round");

  if (event.type === "pick") {
    if (round.picks[event.seat] !== null)
      return reject(state, "already_picked");
    if (event.now < round.opensAt) return reject(state, "not_open");
    if (event.now > round.resolveAt) return reject(state, "too_late");

    const picks = { ...round.picks, [event.seat]: event.card };
    const locked: MatchEffect = {
      type: "pick_locked",
      round: round.number,
      seat: event.seat,
    };
    if (picks.p1 === null || picks.p2 === null) {
      return {
        ok: true,
        state: { ...state, round: { ...round, picks } },
        effects: [locked],
      };
    }
    // Both locked in: skip the rest of the countdown, after lockedMs (or at
    // the round's end, if that is sooner).
    const { lockedMs } = state.config;
    if (lockedMs === 0)
      return resolveRound(
        state,
        pair(picks.p1, picks.p2),
        pair(false, false),
        event.now,
        [locked]
      );
    return {
      ok: true,
      state: {
        ...state,
        round: {
          ...round,
          picks,
          resolveAt: Math.min(event.now + lockedMs, round.resolveAt),
        },
      },
      effects: [locked],
    };
  }

  // event.type === "deadline": due at resolveAt; with both locked in that is
  // the moment the reveal was held to.
  const bothLocked = round.picks.p1 !== null && round.picks.p2 !== null;
  if (event.now < (bothLocked ? round.resolveAt : round.deadline))
    return reject(state, "too_early");
  const cards = mapPair(round.picks, (card) => card ?? randomCard(rng));
  const autoPicked = mapPair(round.picks, (card) => card === null);
  return resolveRound(state, cards, autoPicked, event.now, []);
}

function openRound(
  live: Live,
  number: number,
  opensAt: number,
  effects: MatchEffect[]
): StepResult {
  const deadline = opensAt + live.config.roundMs;
  const resolveAt = deadline + live.config.graceMs;
  const round: RoundState = {
    number,
    opensAt,
    deadline,
    resolveAt,
    picks: pair(null, null),
  };
  return {
    ok: true,
    state: { ...live, phase: "in_round", round },
    effects: [
      ...effects,
      {
        type: "round_started",
        round: number,
        opensAt,
        deadline,
        resolveAt,
        hearts: live.hearts,
      },
    ],
  };
}

function resolveRound(
  state: Extract<MatchState, { phase: "in_round" }>,
  cards: Pair<Card>,
  autoPicked: Pair<boolean>,
  now: number,
  effects: MatchEffect[]
): StepResult {
  const roundNo = state.round.number;
  const outcome = resolveCards(cards.p1, cards.p2);
  const loser: Seat | null = outcome === "tie" ? null : otherSeat(outcome);

  const hearts = mapPair(state.hearts, (h, seat) =>
    seat === loser ? h - 1 : h
  );
  const afkStreak = mapPair(state.afkStreak, (n, seat) =>
    autoPicked[seat] ? n + 1 : 0
  );
  const lastRound: ResolvedRound = {
    round: roundNo,
    cards,
    autoPicked,
    loser,
  };
  const live: Live = { config: state.config, hearts, afkStreak, lastRound };
  const all: MatchEffect[] = [
    ...effects,
    { type: "round_resolved", hearts, ...lastRound },
  ];

  // An AFK forfeit comes first: a player who stops playing loses even if a
  // random card happened to win them this round.
  const afk = SEATS.filter((s) => afkStreak[s] >= state.config.afkLimit);
  if (afk.length > 0) {
    const winner = afk.length === 2 ? null : otherSeat(afk[0]!);
    return end(live, roundNo, winner, "forfeit_afk", all);
  }
  if (loser !== null && hearts[loser] === 0) {
    return end(live, roundNo, otherSeat(loser), "hearts", all);
  }
  return openRound(live, roundNo + 1, now + state.config.revealMs, all);
}

function end(
  live: Live,
  roundsPlayed: number,
  winner: Seat | null,
  reason: EndReason,
  effects: MatchEffect[]
): StepResult {
  return {
    ok: true,
    state: { ...live, phase: "ended", roundsPlayed, winner, reason },
    effects: [
      ...effects,
      {
        type: "match_ended",
        winner,
        reason,
        hearts: live.hearts,
        rounds: roundsPlayed,
      },
    ],
  };
}
