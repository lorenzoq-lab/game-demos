// @vitest-environment jsdom
// The panel's controller against the real engine: what it sends, and what it
// shows, through a paid spin, a whole Free Spins feature and a Sprint Finish.
// Reels land when the test says so; timers run on a fake clock.
import type { ActionRequest } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import { BONUS, OPENING_REELS, RULES } from "../rules/config";
import {
  applyAction,
  createState,
  type SlotsAction,
  type SlotsState,
} from "../rules/engine";
import type { ReelResult } from "../rules/slots";
import type { SymbolId } from "../rules/symbols";
import { matrix, scripted } from "../rules/testing";
import { viewOf } from "../rules/view";
import { createSlotGameController, type GameEvent } from "./controller";

const loss = OPENING_REELS as unknown as ReelResult;
const top = (row: readonly SymbolId[]): ReelResult =>
  matrix([
    row,
    ["shoes", "wild", "medal", "shoes", "cap"],
    ["cap", "energy-drink", "medal", "stopwatch", "shoes"],
  ]);
const scatters = top(["scatter", "cap", "scatter", "bib", "scatter"]);
const bonuses = top(["bonus", "cap", "bonus", "bib", "bonus"]);

/**
 * `lose` picks the actions that never reach the server (a dropped request or
 * a refusal): the host still answers, as it does, without throwing.
 */
function harness(
  grids: readonly ReelResult[],
  lose: (
    action: ActionRequest,
    sent: readonly ActionRequest[]
  ) => boolean = () => false
) {
  const rng = scripted(grids, loss);
  let table: SlotsState = createState("sprint-royale-1");
  let balance = 10_000;
  let now = 0;
  const sent: ActionRequest[] = [];
  const apply = (action: ActionRequest) => {
    const result = applyAction(
      table,
      { ...action, playerId: "p1" } as SlotsAction,
      rng,
      now
    );
    if (!result.ok) return;
    table = result.state;
    for (const event of result.events)
      balance += event.type === "chipsPaid" ? event.amount : -event.amount;
  };
  apply({ type: "sit", seat: 0 });

  let timers: { at: number; run: () => void; id: number }[] = [];
  let nextId = 1;
  const events: GameEvent[] = [];
  const controller = createSlotGameController({
    onEvent: (event) => events.push(event),
    schedule: (run, delay) => {
      const id = nextId++;
      timers.push({ at: now + delay, run, id });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    cancel: (id) => {
      timers = timers.filter((timer) => timer.id !== (id as unknown as number));
    },
  });
  controller.connect({
    act: async (action) => {
      sent.push(action);
      if (!lose(action, sent)) apply(action);
    },
    t: (key) => key,
  });
  controller.mount();

  /** The host's next poll: the table as the server shows it now. */
  const poll = async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    controller.sync(viewOf(table, "p1"), balance);
  };
  /** Polls, lands any spinning reels, and runs the next timer. */
  async function play(until: () => boolean, steps = 400) {
    for (let step = 0; step < steps; step += 1) {
      await poll();
      if (until()) return;
      const shown = controller.getSnapshot();
      if (shown.spin && shown.stoppedReels.length < 5) {
        for (let index = 0; index < 5; index += 1)
          controller.reelStopped(shown.spin.id, index);
        continue;
      }
      const due = timers.sort((a, b) => a.at - b.at).shift();
      if (due) {
        now = Math.max(now, due.at);
        due.run();
      }
    }
    await poll();
  }
  return {
    controller,
    events,
    sent,
    play,
    poll,
    balance: () => balance,
    state: () => controller.getSnapshot(),
  };
}

describe("the controller with the engine", () => {
  it("spins, lands, settles and shows the result", async () => {
    const h = harness([top(Array<SymbolId>(5).fill("trophy"))]);
    await h.poll();
    expect(h.controller.spin()).toBe(true);
    await h.play(() => h.state().outcome !== null);
    expect(h.sent).toEqual([
      { type: "spin", amount: RULES.initialBet },
      { type: "settle" },
    ]);
    const win = h.state().outcome!.totalWin;
    expect(win).toBeGreaterThan(0);
    expect(h.state().win).toBe(win);
    expect(h.state().presentationId).not.toBe("base");
    expect(h.balance()).toBe(10_000 - RULES.initialBet + win);
    expect(h.state().balance).toBe(h.balance());
  });

  it("plays a whole Free Spins feature, then returns to the base game", async () => {
    const h = harness([scatters]);
    await h.poll();
    h.controller.spin();
    await h.play(() => h.state().freeSpins !== null);
    expect(h.state().freeSpins?.phase).toBe("trigger");
    expect(h.state().freeSpins?.remaining).toBe(RULES.freeSpinCount);
    await h.play(
      () =>
        h.state().freeSpins === null &&
        h.state().notice === "sprint-royale.notice.freeOver"
    );
    const spins = h.sent.filter((action) => action.type === "spin");
    expect(spins[0]).toEqual({ type: "spin", amount: RULES.initialBet });
    // Free spins carry no amount: the server locks the triggering bet.
    expect(spins.slice(1)).toEqual(
      Array(RULES.freeSpinCount).fill({ type: "spin" })
    );
    expect(h.sent.filter((action) => action.type === "settle")).toHaveLength(
      RULES.freeSpinCount + 1
    );
    expect(h.sent.at(-1)).toEqual({ type: "continue" });
    expect(h.state().status).toBe("idle");
    expect(h.state().presentationId).toBe("base");
    expect(h.state().balance).toBe(h.balance());
    // A completed feature ends; only one cut short is skipped.
    expect(
      h.events
        .filter((event) => event.type === "free-spins-phase")
        .map((event) => event.phase)
    ).toEqual(["started", "completed", "ended"]);
  });

  it("lets the panel go after a paid spin that never reached the server", async () => {
    const h = harness([], (action) => action.type === "spin");
    await h.poll();
    expect(h.controller.spin()).toBe(true);
    await h.play(() => h.state().status === "idle");
    expect(h.state().status).toBe("idle");
    expect(h.balance()).toBe(10_000);
    expect(h.sent).toEqual([{ type: "spin", amount: RULES.initialBet }]);
  });

  it("finishes Free Spins after a lost free spin, settle and Continue", async () => {
    const count = (type: string, sent: readonly ActionRequest[]) =>
      sent.filter((action) => action.type === type).length;
    // Lost once each: the third spin (the second free one), the fourth
    // settle, and the first Continue.
    const h = harness([scatters], (action, sent) =>
      action.type === "spin"
        ? count("spin", sent) === 3
        : action.type === "settle"
          ? count("settle", sent) === 4
          : action.type === "continue" && count("continue", sent) === 1
    );
    await h.poll();
    h.controller.spin();
    await h.play(
      () =>
        h.state().freeSpins === null &&
        h.state().notice === "sprint-royale.notice.freeOver"
    );
    expect(h.state().freeSpins).toBeNull();
    expect(count("spin", h.sent)).toBe(RULES.freeSpinCount + 2);
    expect(count("settle", h.sent)).toBe(RULES.freeSpinCount + 2);
    expect(count("continue", h.sent)).toBe(2);
    expect(h.state().status).toBe("idle");
    expect(h.state().balance).toBe(h.balance());
  });

  it("opens the Sprint Finish, takes three picks, and closes it", async () => {
    const h = harness([bonuses]);
    await h.poll();
    h.controller.spin();
    await h.play(() => h.state().bonus?.phase === "selecting");
    const entry = h.state().bonus!;
    expect(h.state().presentationId).toBe("bonus");
    // A covered flag can't be picked twice; each pick is one action.
    for (const index of [0, 3, 4]) {
      expect(h.controller.pickBonus(entry.id, index)).toBe(true);
      await h.poll();
    }
    expect(h.controller.pickBonus(entry.id, 1)).toBe(false);
    expect(h.state().bonus?.phase).toBe("completed");
    expect(h.state().bonus?.selections).toHaveLength(BONUS.selections);
    const paid = h.state().bonus!.totalWin;
    expect(paid).toBeGreaterThan(0);
    expect(h.state().win).toBe(paid);
    expect(h.controller.continueBonus(entry.id)).toBe(true);
    await h.poll();
    expect(h.state().bonus).toBeNull();
    expect(h.state().presentationId).toBe("base");
    expect(h.sent.slice(-4)).toEqual([
      { type: "pick", spot: "0" },
      { type: "pick", spot: "3" },
      { type: "pick", spot: "4" },
      { type: "continue" },
    ]);
    expect(h.state().balance).toBe(h.balance());
  });
});
