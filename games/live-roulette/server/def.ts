// live-roulette as the game service runs it: VCW's GameDef over the pure
// rules in rules/.
import {
  actionType,
  HttpError,
  requireNumber,
  type GameDef,
} from "@casino/sdk";
import {
  applyAction,
  CHIP_VALUES,
  createState,
  GAME_ID,
  MAX_STAKE,
  playersOf,
  SEATS,
  seatOf,
  tickState,
  type RouletteAction,
  type RouletteState,
} from "../rules/engine";
import type { RouletteView } from "../rules/view";

const TYPES = [
  "sit",
  "leave",
  "bet",
  "unbet",
  "undo",
  "clear",
  "rebet",
  "spin",
  "settle",
] as const;

function requireSpot(spot: unknown): string {
  if (typeof spot !== "string" || spot === "")
    throw new HttpError(400, "spot is required");
  return spot;
}

export const liveRouletteGame: GameDef<
  RouletteState,
  RouletteAction,
  RouletteView
> = {
  create: createState,
  parse(body, playerId) {
    const type = actionType(TYPES, body);
    switch (type) {
      case "sit":
        return { type, playerId, seat: requireNumber(body.seat, "seat") };
      case "bet":
        return {
          type,
          playerId,
          spot: requireSpot(body.spot),
          amount: requireNumber(body.amount, "amount"),
        };
      case "unbet":
        return { type, playerId, spot: requireSpot(body.spot) };
      default:
        return { type, playerId };
    }
  },
  apply: applyAction,
  tick: tickState,
  view(state, viewerId) {
    const round = viewerId ? state.players[viewerId] : undefined;
    return {
      id: state.id,
      game: GAME_ID,
      yourSeat: viewerId ? seatOf(state, viewerId) : -1,
      freeSeat: state.seats.indexOf(null),
      seats: SEATS,
      seated: state.seats.filter((id) => id !== null).length,
      bets: round?.bets ?? {},
      placed: round?.placed.length ?? 0,
      spin: round?.spin ?? null,
      last: round?.last ?? null,
      history: round?.history ?? [],
      chipValues: CHIP_VALUES,
      maxStake: MAX_STAKE,
    };
  },
  seatOf,
  players: playersOf,
  deadline: () => null,
  ref: (state) => `${state.id}#${state.ref}`,
  summary: (state) => ({
    seats: SEATS,
    seated: state.seats.filter((id) => id !== null).length,
    minBet: CHIP_VALUES[0],
    maxBet: MAX_STAKE,
  }),
};
