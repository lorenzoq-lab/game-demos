// A rock-paper-scissors table, pure: its seats and the guest profile of each
// seated player, the quick-match queue, challenges between seated players
// (in the lobbies and at the quick-match table, where accepting one leaves
// the queue), and the matches (match.ts) being played at it, several at
// once. No clock or randomness of its own.
//
// Chips: queuing, challenging, accepting and playing the AI each put the
// player's stake in (one chipsCommitted). A match pays its winner; a queue
// spot or challenge that never becomes a match gives its stake back.
//
// Nobody leaves a running match: a player who stops picking forfeits it
// (AFK_AUTO_PICK_LIMIT random cards in a row). Leaving the table otherwise
// gives back any stake waiting in the queue or in a challenge.
//
// The quick-match and lobby tables keep the AI in their last seat (the
// resident AI): challenged like anyone, it accepts at once, and plays as at
// the AI's tables, the house matching the stake. It plays any number of
// challengers at once, and never leaves.
import type { ChipEvent, EngineResult, Rng } from "@casino/sdk";
import { randomCard, type Card } from "./cards";
import {
  createMatch,
  createMatchConfig,
  HEARTS_DEFAULT,
  HEARTS_MAX,
  HEARTS_MIN,
  step,
  type EndReason,
  type MatchState,
  type StepResult,
  type ResolvedRound,
} from "./match";
import {
  AI_WAGER_MAX,
  AI_WAGER_MIN,
  CHALLENGE_MAX,
  CHALLENGE_MIN,
  CHALLENGE_TTL_MS,
  isAiWager,
  isChallengeStake,
  isName,
  isQueueStake,
  kindOf,
  SEATS_BY_KIND,
  type TableKind,
} from "./tables";

export { GAME_ID } from "./tables";

export const AVATARS = ["circle", "triangle", "square"] as const;
export type Avatar = (typeof AVATARS)[number];
export const isAvatar = (value: unknown): value is Avatar =>
  (AVATARS as readonly unknown[]).includes(value);
export const AI_AVATAR: Avatar = "square";
/** How far into a round the AI picks its card. */
export const AI_THINK_MS = 1_200;
/** Quick matches play to the default hearts (the prototype's queue rule). */
export const QUEUE_HEARTS = HEARTS_DEFAULT;

/**
 * The resident AI's seat holder: not a player id the service hands out (they
 * never start with "@"), so no guest is ever taken for it.
 */
export const RESIDENT_AI = "@ai";
const RESIDENT_AI_PROFILE: Profile = { name: "Dealer", avatar: AI_AVATAR };

/** The name and avatar a guest signs up with at the table. */
export interface Profile {
  name: string;
  avatar: Avatar;
}

/** A match at this table between two players; `null` is the AI. */
export interface Game {
  no: number;
  players: [string, string | null];
  /** Chips each side put in; the AI puts none in (the house pays its side). */
  stakes: [number, number];
  match: MatchState;
  /** Once the match is over: what each player got back, by id. */
  payouts: Record<string, number> | null;
  /** Side index (0, 1) of the winner once over; null for a refund. */
  winner: number | null;
  /** The match's resolved rounds, oldest first (the panel's history). */
  rounds: ResolvedRound[];
}

/** Rounds a game keeps for its history: far more than a match plays. */
export const ROUNDS_KEPT = 50;

export interface Challenge {
  from: string;
  to: string;
  stake: number;
  hearts: number;
  expiresAt: number;
}

export interface QueueSpot {
  playerId: string;
  stake: number;
}

export interface RpsState {
  id: string;
  kind: TableKind;
  seats: (string | null)[];
  profiles: Record<string, Profile>;
  /** Quick match: who is waiting, in the order they joined. */
  queue: QueueSpot[];
  /** Lobby: open challenges. */
  challenges: Challenge[];
  /** Running matches, and each player's last finished one (for its result). */
  games: Game[];
  /** The number the next match gets; the ledger's ref. */
  nextNo: number;
}

export type RpsAction =
  | {
      type: "sit";
      playerId: string;
      seat: number;
      profile: Profile;
    }
  | { type: "leave"; playerId: string }
  /** Quick match: wait for an opponent at a stake. */
  | { type: "queue"; playerId: string; amount: number }
  | { type: "unqueue"; playerId: string }
  /** Lobby: challenge the player in a seat. */
  | {
      type: "challenge";
      playerId: string;
      seat: number;
      amount: number;
      hearts: number;
    }
  /** Lobby: answer the challenge from the player in a seat. */
  | { type: "accept"; playerId: string; seat: number }
  | { type: "decline"; playerId: string; seat: number }
  /** Lobby: withdraw your own challenge. */
  | { type: "cancel"; playerId: string }
  /** AI: put a wager in and start a match. */
  | { type: "play"; playerId: string; amount: number }
  | { type: "pick"; playerId: string; card: Card };

export function createState(id: string): RpsState {
  const kind = kindOf(id);
  const seats: (string | null)[] = Array.from(
    { length: SEATS_BY_KIND[kind] },
    () => null
  );
  // The resident AI takes the last seat where players challenge each other.
  const resident = kind !== "ai";
  if (resident) seats[seats.length - 1] = RESIDENT_AI;
  return {
    id,
    kind,
    seats,
    profiles: resident ? { [RESIDENT_AI]: RESIDENT_AI_PROFILE } : {},
    queue: [],
    challenges: [],
    games: [],
    nextNo: 1,
  };
}

export const seatOf = (state: RpsState, playerId: string): number =>
  state.seats.indexOf(playerId);

/** The seated players, without the resident AI (the service's players). */
export const seatedPlayers = (state: RpsState): string[] =>
  state.seats.filter((id): id is string => id !== null && id !== RESIDENT_AI);

const running = (game: Game): boolean => game.match.phase === "in_round";

/** The player's running match, if any. */
export const runningGameOf = (
  state: RpsState,
  playerId: string
): Game | undefined =>
  state.games.find((g) => running(g) && g.players.includes(playerId));

/** The player's latest match, running or finished. */
export const lastGameOf = (
  state: RpsState,
  playerId: string
): Game | undefined =>
  state.games.findLast((g) => g.players.includes(playerId));

/** What the player is doing, if anything: they can start nothing else meanwhile. */
export function busyWith(
  state: RpsState,
  playerId: string
): "playing" | "queued" | "challenging" | null {
  if (runningGameOf(state, playerId)) return "playing";
  if (state.queue.some((q) => q.playerId === playerId)) return "queued";
  if (state.challenges.some((c) => c.from === playerId)) return "challenging";
  return null;
}

const refuse = (error: string): EngineResult<RpsState> => ({
  ok: false,
  error,
});

const committed = (playerId: string, amount: number): ChipEvent => ({
  type: "chipsCommitted",
  playerId,
  amount,
  reason: "stake",
});

const refund = (playerId: string, amount: number): ChipEvent => ({
  type: "chipsPaid",
  playerId,
  amount,
  reason: "refund",
});

const BUSY: Readonly<Record<string, string>> = {
  playing: "finish your match first",
  queued: "you are already waiting for a match",
  challenging: "you already have a challenge out",
};

/**
 * Starts a match between two sides, dropping their finished ones (a player
 * keeps only their latest result).
 */
function startGame(
  state: RpsState,
  players: [string, string | null],
  stakes: [number, number],
  hearts: number,
  now: number,
  rng: Rng
): RpsState {
  const started = step(
    createMatch(createMatchConfig({ hearts })),
    { type: "start", now },
    rng
  );
  if (!started.ok) throw new Error(`match did not start: ${started.reason}`);
  const game: Game = {
    no: state.nextNo,
    players,
    stakes,
    match: started.state,
    payouts: null,
    winner: null,
    rounds: [],
  };
  const involved = (g: Game) =>
    g.players.some((p) => p !== null && players.includes(p));
  return {
    ...state,
    games: [...state.games.filter((g) => running(g) || !involved(g)), game],
    nextNo: state.nextNo + 1,
  };
}

/** Puts a stepped match back, paying out if it has just ended. */
function afterStep(
  state: RpsState,
  game: Game,
  stepped: Extract<StepResult, { ok: true }>
): { state: RpsState; events: ChipEvent[] } {
  const match = stepped.state;
  const resolved: ResolvedRound[] = stepped.effects.flatMap((e) =>
    e.type === "round_resolved"
      ? [
          {
            round: e.round,
            cards: e.cards,
            autoPicked: e.autoPicked,
            loser: e.loser,
          },
        ]
      : []
  );
  let next: Game = {
    ...game,
    match,
    rounds:
      resolved.length > 0
        ? [...game.rounds, ...resolved].slice(-ROUNDS_KEPT)
        : game.rounds,
  };
  const events: ChipEvent[] = [];
  if (match.phase === "ended") {
    const winner = match.winner === null ? null : match.winner === "p1" ? 0 : 1;
    const pot = game.stakes[0] + game.stakes[1];
    const payouts: Record<string, number> = {};
    game.players.forEach((playerId, side) => {
      if (playerId === null) return;
      let paid: number;
      if (winner === null) paid = game.stakes[side]!;
      else if (winner !== side) paid = 0;
      // Against the AI the house matches the wager.
      else paid = game.players.includes(null) ? game.stakes[side]! * 2 : pot;
      payouts[playerId] = paid;
      if (paid > 0)
        events.push({
          type: "chipsPaid",
          playerId,
          amount: paid,
          reason: winner === null ? "refund" : "win",
        });
    });
    next = { ...next, payouts, winner };
  }
  return {
    state: {
      ...state,
      games: state.games.map((g) => (g.no === game.no ? next : g)),
    },
    events,
  };
}

/** Drops the challenges either player is in, giving their stakes back. */
function dropChallenges(
  state: RpsState,
  players: readonly string[]
): { state: RpsState; events: ChipEvent[] } {
  const gone = state.challenges.filter(
    (c) => players.includes(c.from) || players.includes(c.to)
  );
  return {
    state: {
      ...state,
      challenges: state.challenges.filter((c) => !gone.includes(c)),
    },
    events: gone.map((c) => refund(c.from, c.stake)),
  };
}

export function applyAction(
  state: RpsState,
  action: RpsAction,
  rng: Rng,
  now: number
): EngineResult<RpsState> {
  const me = action.playerId;
  if (me === RESIDENT_AI) return refuse("the AI's seat is its own");
  const seat = seatOf(state, me);
  if (action.type === "sit") {
    if (seat !== -1) return refuse("you are already seated");
    if (
      !Number.isInteger(action.seat) ||
      action.seat < 0 ||
      action.seat >= state.seats.length
    )
      return refuse("no such seat");
    if (state.seats[action.seat] !== null) return refuse("that seat is taken");
    if (!isName(action.profile.name))
      return refuse("names are 3 to 20 letters, digits or underscores");
    const taken = Object.entries(state.profiles).some(
      ([id, p]) =>
        id !== me &&
        state.seats.includes(id) &&
        p.name.toLowerCase() === action.profile.name.toLowerCase()
    );
    if (taken) return refuse("someone at this table has that name");
    return {
      ok: true,
      state: {
        ...state,
        seats: state.seats.with(action.seat, me),
        profiles: { ...state.profiles, [me]: action.profile },
      },
      events: [],
    };
  }
  if (seat === -1) return refuse("take a seat first");
  const busy = busyWith(state, me);

  switch (action.type) {
    case "leave": {
      if (busy === "playing") return refuse(BUSY.playing!);
      const queued = state.queue.find((q) => q.playerId === me);
      const dropped = dropChallenges(state, [me]);
      const { [me]: _gone, ...profiles } = dropped.state.profiles;
      return {
        ok: true,
        state: {
          ...dropped.state,
          seats: state.seats.with(seat, null),
          profiles,
          queue: state.queue.filter((q) => q.playerId !== me),
          games: state.games.filter(
            (g) => running(g) || !g.players.includes(me)
          ),
        },
        events: [
          ...(queued ? [refund(me, queued.stake)] : []),
          ...dropped.events,
        ],
      };
    }
    case "queue": {
      if (state.kind !== "quick") return refuse("this table has no queue");
      if (busy) return refuse(BUSY[busy]!);
      if (!isQueueStake(action.amount)) return refuse("no queue at that stake");
      const other = state.queue.find((q) => q.stake === action.amount);
      if (!other)
        return {
          ok: true,
          state: {
            ...state,
            queue: [...state.queue, { playerId: me, stake: action.amount }],
          },
          events: [committed(me, action.amount)],
        };
      // Both players are now taken: the challenges made to them lapse.
      const dropped = dropChallenges(
        { ...state, queue: state.queue.filter((q) => q !== other) },
        [other.playerId, me]
      );
      const paired = startGame(
        dropped.state,
        [other.playerId, me],
        [other.stake, action.amount],
        QUEUE_HEARTS,
        now,
        rng
      );
      return {
        ok: true,
        state: paired,
        events: [committed(me, action.amount), ...dropped.events],
      };
    }
    case "unqueue": {
      const queued = state.queue.find((q) => q.playerId === me);
      if (!queued) return refuse("you are not waiting for a match");
      return {
        ok: true,
        state: { ...state, queue: state.queue.filter((q) => q !== queued) },
        events: [refund(me, queued.stake)],
      };
    }
    case "challenge": {
      if (state.kind === "ai")
        return refuse("the AI's tables have no challenges");
      if (busy) return refuse(BUSY[busy]!);
      const target = state.seats[action.seat] ?? null;
      if (target === null) return refuse("nobody is sitting there");
      if (target === me) return refuse("you can't challenge yourself");
      if (busyWith(state, target) === "playing")
        return refuse("they are playing a match");
      if (!isChallengeStake(action.amount))
        return refuse(
          `challenges are ${CHALLENGE_MIN} to ${CHALLENGE_MAX} chips, in hundreds`
        );
      if (
        !Number.isInteger(action.hearts) ||
        action.hearts < HEARTS_MIN ||
        action.hearts > HEARTS_MAX
      )
        return refuse(`matches are ${HEARTS_MIN} to ${HEARTS_MAX} hearts`);
      // The resident AI accepts at once and plays as the AI does: the house
      // matches the stake. The challenger is now taken: challenges made to
      // them lapse, as on accepting one.
      if (target === RESIDENT_AI) {
        const dropped = dropChallenges(state, [me]);
        return {
          ok: true,
          state: startGame(
            dropped.state,
            [me, null],
            [action.amount, 0],
            action.hearts,
            now,
            rng
          ),
          events: [committed(me, action.amount), ...dropped.events],
        };
      }
      return {
        ok: true,
        state: {
          ...state,
          challenges: [
            ...state.challenges,
            {
              from: me,
              to: target,
              stake: action.amount,
              hearts: action.hearts,
              expiresAt: now + CHALLENGE_TTL_MS,
            },
          ],
        },
        events: [committed(me, action.amount)],
      };
    }
    case "accept":
    case "decline": {
      const from = state.seats[action.seat] ?? null;
      const challenge = state.challenges.find(
        (c) => c.from === from && c.to === me
      );
      if (!challenge) return refuse("that challenge is gone");
      if (action.type === "decline")
        return {
          ok: true,
          state: {
            ...state,
            challenges: state.challenges.filter((c) => c !== challenge),
          },
          events: [refund(challenge.from, challenge.stake)],
        };
      // Accepting while waiting in the quick-match queue leaves the queue.
      if (busy && busy !== "queued") return refuse(BUSY[busy]!);
      const queued = state.queue.find((q) => q.playerId === me);
      // Both players are now taken: every other challenge they're in lapses.
      const dropped = dropChallenges(
        {
          ...state,
          queue: state.queue.filter((q) => q !== queued),
          challenges: state.challenges.filter((c) => c !== challenge),
        },
        [challenge.from, me]
      );
      return {
        ok: true,
        state: startGame(
          dropped.state,
          [challenge.from, me],
          [challenge.stake, challenge.stake],
          challenge.hearts,
          now,
          rng
        ),
        events: [
          ...(queued ? [refund(me, queued.stake)] : []),
          committed(me, challenge.stake),
          ...dropped.events,
        ],
      };
    }
    case "cancel": {
      const mine = state.challenges.find((c) => c.from === me);
      if (!mine) return refuse("you have no challenge out");
      return {
        ok: true,
        state: {
          ...state,
          challenges: state.challenges.filter((c) => c !== mine),
        },
        events: [refund(me, mine.stake)],
      };
    }
    case "play": {
      if (state.kind !== "ai") return refuse("the AI plays at its own tables");
      if (busy) return refuse(BUSY[busy]!);
      if (!isAiWager(action.amount))
        return refuse(
          `wagers are ${AI_WAGER_MIN} to ${AI_WAGER_MAX} chips, in hundreds`
        );
      return {
        ok: true,
        state: startGame(
          state,
          [me, null],
          [action.amount, 0],
          HEARTS_DEFAULT,
          now,
          rng
        ),
        events: [committed(me, action.amount)],
      };
    }
    case "pick": {
      const game = runningGameOf(state, me);
      if (!game || game.match.phase !== "in_round")
        return refuse("no round is open");
      const picked = step(
        game.match,
        {
          type: "pick",
          seat: game.players[0] === me ? "p1" : "p2",
          round: game.match.round.number,
          card: action.card,
          now,
        },
        rng
      );
      if (!picked.ok) {
        if (picked.reason === "already_picked")
          return refuse("you have already picked");
        if (picked.reason === "not_open")
          return refuse("the round hasn't opened yet");
        return refuse("the round is over");
      }
      return { ok: true, ...afterStep(state, game, picked) };
    }
  }
}

type Due =
  | { at: number; kind: "lapse"; challenge: Challenge }
  | { at: number; kind: "ai"; game: Game }
  | { at: number; kind: "deadline"; game: Game };

/** Everything the table's clock has waiting, earliest first. */
function dueSteps(state: RpsState): Due[] {
  const due: Due[] = state.challenges.map((challenge) => ({
    at: challenge.expiresAt,
    kind: "lapse",
    challenge,
  }));
  for (const game of state.games) {
    const m = game.match;
    if (m.phase !== "in_round") continue;
    if (game.players[1] === null && m.round.picks.p2 === null)
      due.push({ at: m.round.opensAt + AI_THINK_MS, kind: "ai", game });
    due.push({ at: m.round.resolveAt, kind: "deadline", game });
  }
  return due.sort((a, b) => a.at - b.at);
}

/** When the table's clock next has something to do, if ever. */
export const nextDueAt = (state: RpsState): number | null =>
  dueSteps(state)[0]?.at ?? null;

/**
 * The earliest step due at `now`, timed at the moment it fell due (so a
 * table caught up late plays out as it would have): a challenge lapsing, the
 * AI's pick, or a round's deadline, which picks at random for anyone who
 * hasn't.
 */
export function tickState(
  state: RpsState,
  rng: Rng,
  now: number
): { state: RpsState; events: ChipEvent[] } | null {
  const due = dueSteps(state)[0];
  if (!due || due.at > now) return null;
  if (due.kind === "lapse")
    return {
      state: {
        ...state,
        challenges: state.challenges.filter((c) => c !== due.challenge),
      },
      events: [refund(due.challenge.from, due.challenge.stake)],
    };
  const match = due.game.match;
  if (match.phase !== "in_round") return null;
  const event =
    due.kind === "ai"
      ? ({
          type: "pick",
          seat: "p2",
          round: match.round.number,
          card: randomCard(rng),
          now: due.at,
        } as const)
      : ({ type: "deadline", round: match.round.number, now: due.at } as const);
  const stepped = step(match, event, rng);
  if (!stepped.ok)
    throw new Error(`table ${state.id}: ${due.kind} failed: ${stepped.reason}`);
  return afterStep(state, due.game, stepped);
}

export type { EndReason };
