// The hello game as the game service runs it: VCW's GameDef over the pure
// engine in rules/.
import {
  actionType,
  HttpError,
  requireNumber,
  type GameDef,
} from "@casino/sdk";
import {
  applyAction,
  createState,
  GAME_ID,
  MAX_BET,
  MIN_BET,
  SEATS,
  seatOf,
  SPOTS,
  tickState,
  type HelloAction,
  type HelloState,
  type Spot,
} from "../rules/engine";
import type { HelloView } from "../rules/view";

export const helloGame: GameDef<HelloState, HelloAction, HelloView> = {
  create: createState,
  parse(body, playerId) {
    const type = actionType(["sit", "leave", "bet"] as const, body);
    if (type === "sit")
      return { type, playerId, seat: requireNumber(body.seat, "seat") };
    if (type === "leave") return { type, playerId };
    if (!SPOTS.includes(body.spot as Spot))
      throw new HttpError(400, "spot is high or low");
    return {
      type,
      playerId,
      spot: body.spot as Spot,
      amount: requireNumber(body.amount, "amount"),
    };
  },
  apply: (state, action, _rng, now) => applyAction(state, action, now),
  tick: tickState,
  view(state, viewerId) {
    return {
      id: state.id,
      game: GAME_ID,
      round: state.round,
      seats: state.seats,
      phase: state.phase,
      bets: state.bets,
      closesAt: state.closesAt,
      resultUntil: state.resultUntil,
      lastRoll: state.lastRoll,
      lastPayouts: state.lastPayouts,
      yourSeat: viewerId ? seatOf(state, viewerId) : -1,
      minBet: MIN_BET,
      maxBet: MAX_BET,
    };
  },
  seatOf,
  players: (state) => [
    ...new Set([
      ...state.seats.filter((id): id is string => id !== null),
      ...Object.keys(state.bets),
    ]),
  ],
  deadline: () => null,
  ref: (state) => `${state.id}#${state.round}`,
  summary: (state) => ({
    seats: SEATS,
    seated: state.seats.filter((id) => id !== null).length,
    minBet: MIN_BET,
    maxBet: MAX_BET,
  }),
};
