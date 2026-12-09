// @vitest-environment jsdom
// The practice table under the panel's real controller, on fake timers: the
// testing tool's Big Win bet goes through the console's bet field, and the
// tutorial's SKIP ends Free Spins cleanly between two spins.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RULES } from "../rules/config";
import type { ActionRequest } from "@casino/sdk";
import { createSlotGameController } from "./controller";
import { createPracticeTable } from "./practice";
import { demoScripts, tutorialBet, tutorialBoards } from "./scripts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function practice() {
  const events: { type: string; phase?: string }[] = [];
  const sent: ActionRequest[] = [];
  const controller = createSlotGameController({
    onEvent: (event) => events.push(event),
  });
  const table = createPracticeTable((view, balance) =>
    controller.sync(view, balance)
  );
  controller.mount();
  controller.connect({
    act: (action) => {
      sent.push(action);
      return table.act(action);
    },
    t: (key) => key,
  });
  table.join();
  const state = () => controller.getSnapshot();
  /** Lands any spinning reels and runs the next timer, until `until`. */
  async function play(until: () => boolean, steps = 400) {
    for (let step = 0; step < steps && !until(); step += 1) {
      const shown = state();
      if (shown.spin && shown.stoppedReels.length < 5) {
        for (let index = 0; index < 5; index += 1)
          controller.reelStopped(shown.spin.id, index);
      } else await vi.advanceTimersToNextTimerAsync();
    }
    expect(until()).toBe(true);
  }
  return { controller, table, events, sent, state, play };
}

describe("sprint-royale practice under the controller", () => {
  it("bets the Big Win scenario's 30,000 through the bet field", async () => {
    const p = practice();
    const script = demoScripts.big;
    p.table.load(script.boards);
    p.controller.editBet(String(script.bet));
    p.controller.commitBet();
    expect(p.state().bet).toBe(script.bet);
    expect(p.controller.spin()).toBe(true);
    await p.play(() => p.state().outcome !== null);
    expect(p.sent[0]).toEqual({ type: "spin", amount: script.bet });
    expect(p.state().outcome?.presentationId).toBe("big-win");
    p.controller.dispose();
    p.table.close();
  });

  it("ends the tutorial's Free Spins on SKIP between spins, and spins no more", async () => {
    const p = practice();
    p.table.load(tutorialBoards["free-spins"]!);
    p.controller.editBet(String(tutorialBet));
    p.controller.commitBet();
    p.controller.spin();
    // Idle between two Free Spins, with one played: SKIP's moment.
    await p.play(
      () =>
        (p.state().freeSpins?.played ?? 0) > 0 &&
        p.state().status === "idle" &&
        p.state().spin === null
    );
    expect(p.table.endFreeSpins()).toBe(true);
    expect(p.state().freeSpins).toBeNull();
    expect(p.state().presentationId).toBe("base");
    expect(p.events).toContainEqual(
      expect.objectContaining({ type: "free-spins-phase", phase: "skipped" })
    );
    const spins = p.sent.filter((action) => action.type === "spin").length;
    expect(spins).toBeLessThan(1 + RULES.freeSpinCount);
    await vi.runAllTimersAsync();
    expect(p.sent.filter((action) => action.type === "spin")).toHaveLength(
      spins
    );
    expect(p.state().status).toBe("idle");
    p.controller.dispose();
    p.table.close();
  });
});
