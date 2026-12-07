// Sprint Royale as the game service runs it: VCW's GameDef over the pure
// rules in rules/.
import {
  actionType,
  HttpError,
  requireNumber,
  type GameDef,
} from "@casino/sdk";
import { RULES } from "../rules/config";
import {
  applyAction,
  createState,
  playersOf,
  SEATS,
  seatOf,
  tickState,
  type SlotsAction,
  type SlotsState,
} from "../rules/engine";
import { viewOf, type SlotsView } from "../rules/view";

const TYPES = ["sit", "leave", "spin", "settle", "pick", "continue"] as const;

function requireSpot(spot: unknown): string {
  if (typeof spot !== "string" || spot === "")
    throw new HttpError(400, "spot is required");
  return spot;
}

export const sprintRoyaleGame: GameDef<SlotsState, SlotsAction, SlotsView> = {
  create: createState,
  parse(body, playerId) {
    const type = actionType(TYPES, body);
    switch (type) {
      case "sit":
        return { type, playerId, seat: requireNumber(body.seat, "seat") };
      case "spin":
        // A Free Spin needs no amount: the feature's bet is locked.
        return body.amount === undefined
          ? { type, playerId }
          : { type, playerId, amount: requireNumber(body.amount, "amount") };
      case "pick":
        return { type, playerId, spot: requireSpot(body.spot) };
      default:
        return { type, playerId };
    }
  },
  apply: applyAction,
  tick: tickState,
  view: viewOf,
  seatOf,
  players: playersOf,
  deadline: () => null,
  ref: (state) => `${state.id}#${state.ref}`,
  summary: (state) => ({
    seats: SEATS,
    seated: state.seats.filter((id) => id !== null).length,
    minBet: RULES.minimumBet,
    maxBet: RULES.betLevels[RULES.betLevels.length - 1]!,
  }),
};
