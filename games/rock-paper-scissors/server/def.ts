// The rock-paper-scissors game as the game service runs it: VCW's GameDef over
// the pure engine in rules/.
import {
  actionType,
  HttpError,
  requireNumber,
  type GameDef,
} from "@casino/sdk";
import { isCard, type Card } from "../rules/cards";
import {
  AI_AVATAR,
  applyAction,
  busyWith,
  createState,
  GAME_ID,
  isAvatar,
  lastGameOf,
  RESIDENT_AI,
  seatedPlayers,
  seatOf,
  tickState,
  type Challenge,
  type Game,
  type RpsAction,
  type RpsState,
} from "../rules/engine";
import {
  HEARTS_DEFAULT,
  HEARTS_MAX,
  HEARTS_MIN,
  type ResolvedRound,
} from "../rules/match";
import { stakesOf } from "../rules/tables";
import type {
  ChallengeView,
  GameView,
  RockPaperScissorsView,
  SideView,
  RevealView,
} from "../rules/view";

const AI_SIDE: SideView = { name: "", avatar: AI_AVATAR, ai: true };

function side(state: RpsState, playerId: string | null): SideView {
  if (playerId === null) return AI_SIDE;
  const p = state.profiles[playerId];
  return { name: p?.name ?? "?", avatar: p?.avatar ?? "circle", ai: false };
}

function revealView(r: ResolvedRound): RevealView {
  return {
    round: r.round,
    cards: [r.cards.p1, r.cards.p2],
    autoPicked: [r.autoPicked.p1, r.autoPicked.p2],
    loser: r.loser === null ? null : r.loser === "p1" ? 0 : 1,
  };
}

function gameView(
  state: RpsState,
  game: Game,
  viewer: string | null
): GameView {
  const m = game.match;
  if (m.phase === "ready") throw new Error("a stored match always started");
  const yourSide = viewer === null ? -1 : game.players.indexOf(viewer);
  const last = m.lastRound;
  return {
    no: game.no,
    sides: [side(state, game.players[0]), side(state, game.players[1])],
    yourSide,
    stakes: game.stakes,
    phase: m.phase,
    hearts: [m.hearts.p1, m.hearts.p2],
    heartsMax: m.config.hearts,
    round:
      m.phase === "in_round"
        ? {
            number: m.round.number,
            opensAt: m.round.opensAt,
            deadline: m.round.deadline,
            locked: [m.round.picks.p1 !== null, m.round.picks.p2 !== null],
            yourPick:
              yourSide === 0
                ? m.round.picks.p1
                : yourSide === 1
                  ? m.round.picks.p2
                  : null,
          }
        : null,
    lastRound: last && revealView(last),
    history: [...game.rounds].reverse().map(revealView),
    reason: m.phase === "ended" ? m.reason : null,
    winner: game.winner,
    yourPayout:
      viewer !== null && game.payouts ? (game.payouts[viewer] ?? null) : null,
  };
}

function challengeView(
  state: RpsState,
  c: Challenge,
  other: string
): ChallengeView {
  return {
    seat: seatOf(state, other),
    name: state.profiles[other]?.name ?? "?",
    stake: c.stake,
    hearts: c.hearts,
    expiresAt: c.expiresAt,
  };
}

/** `avatar:name`, as the panel sends a guest's profile in an action's spot. */
function parseProfile(spot: unknown) {
  const [avatar, name] = typeof spot === "string" ? spot.split(":") : [];
  if (!isAvatar(avatar))
    throw new HttpError(400, "avatar is circle, triangle or square");
  return { avatar, name: name ?? "" };
}

export const rockPaperScissorsGame: GameDef<
  RpsState,
  RpsAction,
  RockPaperScissorsView
> = {
  create: createState,
  parse(body, playerId) {
    const type = actionType(
      [
        "sit",
        "leave",
        "queue",
        "unqueue",
        "challenge",
        "accept",
        "decline",
        "cancel",
        "play",
        "pick",
      ] as const,
      body
    );
    switch (type) {
      case "sit":
        return {
          type,
          playerId,
          seat: requireNumber(body.seat, "seat"),
          profile: parseProfile(body.spot),
        };
      case "queue":
      case "play":
        return { type, playerId, amount: requireNumber(body.amount, "amount") };
      case "challenge":
        return {
          type,
          playerId,
          seat: requireNumber(body.seat, "seat"),
          amount: requireNumber(body.amount, "amount"),
          hearts: Number(body.spot ?? HEARTS_DEFAULT),
        };
      case "accept":
      case "decline":
        return { type, playerId, seat: requireNumber(body.seat, "seat") };
      case "pick":
        if (!isCard(body.spot))
          throw new HttpError(400, "card is rock, paper or scissors");
        return { type, playerId, card: body.spot as Card };
      default:
        return { type, playerId };
    }
  },
  apply: applyAction,
  tick: tickState,
  view(state, viewerId) {
    const yourSeat = viewerId ? seatOf(state, viewerId) : -1;
    const mine = viewerId ? lastGameOf(state, viewerId) : undefined;
    const outgoing = viewerId
      ? state.challenges.find((c) => c.from === viewerId)
      : undefined;
    return {
      id: state.id,
      game: GAME_ID,
      kind: state.kind,
      seats: state.seats.map((id) =>
        id === null
          ? null
          : {
              playerId: id,
              name: state.profiles[id]?.name ?? "?",
              avatar: state.profiles[id]?.avatar ?? "circle",
              ai: id === RESIDENT_AI,
              status: busyWith(state, id) ?? "idle",
              stake: state.queue.find((q) => q.playerId === id)?.stake ?? null,
            }
      ),
      yourSeat,
      queue:
        state.kind === "quick"
          ? stakesOf(state.id).queue.map((stake) => ({
              stake,
              waiting: state.queue.filter((q) => q.stake === stake).length,
              you: state.queue.some(
                (q) => q.stake === stake && q.playerId === viewerId
              ),
            }))
          : [],
      incoming: state.challenges
        .filter((c) => c.to === viewerId)
        .map((c) => challengeView(state, c, c.from)),
      outgoing: outgoing ? challengeView(state, outgoing, outgoing.to) : null,
      yourGame: mine ? gameView(state, mine, viewerId) : null,
      others: state.games
        .filter(
          (g) =>
            g !== mine &&
            g.match.phase === "in_round" &&
            !g.players.includes(null)
        )
        .map((g) => {
          const v = gameView(state, g, null);
          return {
            no: g.no,
            names: [v.sides[0].name, v.sides[1].name],
            hearts: v.hearts,
          };
        }),
      aiAvatar: AI_AVATAR,
      // the table's tier's stakes, for challenges and wagers alike
      limits: {
        challengeMin: stakesOf(state.id).min,
        challengeMax: stakesOf(state.id).max,
        challengeStep: stakesOf(state.id).step,
        heartsMin: HEARTS_MIN,
        heartsMax: HEARTS_MAX,
        heartsDefault: HEARTS_DEFAULT,
        wagerMin: stakesOf(state.id).min,
        wagerMax: stakesOf(state.id).max,
        wagerStep: stakesOf(state.id).step,
      },
    };
  },
  seatOf,
  // the resident AI is no guest of the service: never stood up, never named
  players: seatedPlayers,
  deadline: (state) => {
    const ends = state.games.flatMap((g) =>
      g.match.phase === "in_round" ? [g.match.round.deadline] : []
    );
    return ends.length > 0 ? Math.min(...ends) : null;
  },
  ref: (state) => `${state.id}#${state.nextNo}`,
  summary: (state) => {
    const { min, max, queue } = stakesOf(state.id);
    return {
      seats: state.seats.length,
      seated: state.seats.filter((id) => id !== null).length,
      minBet: state.kind === "quick" ? queue[0]! : min,
      // no limit (the gods' court) is the most a number holds
      maxBet:
        state.kind === "quick"
          ? queue[queue.length - 1]!
          : (max ?? Number.MAX_SAFE_INTEGER),
    };
  },
};
