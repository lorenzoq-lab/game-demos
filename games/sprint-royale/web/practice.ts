// A practice table in the browser, for the tutorial and the development
// testing tool: the game's own rules (rules/engine.ts) on prearranged boards,
// with a practice balance. It stands in for the server: the controller sends
// it the same actions and takes in the same views, so practice plays exactly
// as the table does. No chips move and the server is never asked.
import type { ActionRequest, Rng } from "@casino/sdk";
import {
  applyAction,
  createState,
  type SlotsAction,
  type SlotsState,
} from "../rules/engine";
import { SYMBOL_WEIGHTS } from "../rules/config";
import type { ReelResult } from "../rules/slots";
import type { SymbolId } from "../rules/symbols";
import { viewOf, type SlotsView } from "../rules/view";
import { quietBoard } from "./scripts";

/** slots-demo's practice balance (its fixed readout), in chips. */
export const practiceBalance = 999_999_999;

const player = "practice";
const weights = Object.entries(SYMBOL_WEIGHTS) as [SymbolId, number][];
const totalWeight = weights.reduce((sum, [, weight]) => sum + weight, 0);
/** A draw inside each symbol's range of the weighted draw (rules/slots.ts). */
const drawFor = new Map<SymbolId, number>();
{
  let offset = 0;
  for (const [symbol, weight] of weights) {
    drawFor.set(symbol, offset + Math.floor(weight / 2));
    offset += weight;
  }
}

/**
 * An Rng that deals the loaded boards' symbols to the reels' weighted draws,
 * reel by reel and top to bottom. Any other draw (the Sprint Finish shuffle)
 * takes its highest value, which leaves the reward flags in their listed
 * order. With nothing loaded it deals a board that wins nothing.
 */
export function createScriptedRng() {
  let draws: SymbolId[] = [];
  let cursor = 0;
  return {
    load(boards: readonly ReelResult[]) {
      draws = boards.flatMap((board) => board.flat());
      cursor = 0;
    },
    /** Draws not yet dealt. */
    remaining: () => draws.length - cursor,
    rng: {
      int(maxExclusive: number): number {
        if (maxExclusive !== totalWeight) return maxExclusive - 1;
        if (cursor >= draws.length) {
          draws = quietBoard.flat();
          cursor = 0;
        }
        return drawFor.get(draws[cursor++]!)!;
      },
    } satisfies Rng,
  };
}

/** The action the game service would parse from the panel's request (server/def.ts). */
function parse(action: ActionRequest): SlotsAction | null {
  switch (action.type) {
    case "spin":
      return typeof action.amount === "number"
        ? { type: "spin", playerId: player, amount: action.amount }
        : { type: "spin", playerId: player };
    case "settle":
    case "continue":
      return { type: action.type, playerId: player };
    case "pick":
      return typeof action.spot === "string"
        ? { type: "pick", playerId: player, spot: action.spot }
        : null;
    default:
      // Sitting and leaving belong to the real table.
      return null;
  }
}

export type PracticeTable = ReturnType<typeof createPracticeTable>;

/**
 * `onView` gets each new view and balance, after the action that made it
 * resolves, as a poll of the real table would bring it.
 */
export function createPracticeTable(
  onView: (view: SlotsView, balance: number) => void
) {
  const scripted = createScriptedRng();
  const seated = applyAction(
    createState("practice"),
    { type: "sit", playerId: player, seat: 0 },
    scripted.rng,
    Date.now()
  );
  if (!seated.ok) throw new Error(seated.error);
  let state: SlotsState = seated.state;
  let balance = practiceBalance;
  let closed = false;
  let delivery: ReturnType<typeof setTimeout> | undefined;

  const view = () => viewOf(state, player);
  function deliver() {
    clearTimeout(delivery);
    delivery = setTimeout(() => {
      delivery = undefined;
      if (!closed) onView(view(), balance);
    }, 0);
  }

  return {
    view,
    balance: () => balance,
    /** Deals these boards to the next spins. */
    load(boards: readonly ReelResult[]) {
      scripted.load(boards);
    },
    /** Symbols loaded and not yet dealt. */
    unused: () => scripted.remaining(),
    /** The controller's connection: applies the action as the server would. */
    act(request: ActionRequest): Promise<void> {
      const action = parse(request);
      if (action && !closed) {
        const result = applyAction(state, action, scripted.rng, Date.now());
        if (result.ok) {
          state = result.state;
          for (const event of result.events) {
            if (event.type === "chipsCommitted") balance -= event.amount;
            else if (event.type === "chipsPaid") balance += event.amount;
          }
        }
      }
      deliver();
      return Promise.resolve();
    },
    /**
     * Ends the Free Spins in play without playing the rest (the tutorial's
     * SKIP), once no Free Spin is in play. Practice only: the real table has
     * no such step. Call it only while the controller is idle between spins:
     * the view goes to it at once, before its next Free Spin is due.
     */
    endFreeSpins(): boolean {
      const machine = state.players[player];
      if (closed || !machine?.freeSpins || machine.spin) return false;
      state = {
        ...state,
        players: {
          ...state.players,
          [player]: { ...machine, freeSpins: null },
        },
      };
      clearTimeout(delivery);
      delivery = undefined;
      onView(view(), balance);
      return true;
    },
    /** Shows the current view at once: the controller's first sync joins it. */
    join() {
      onView(view(), balance);
    },
    close() {
      closed = true;
      clearTimeout(delivery);
    },
  };
}
