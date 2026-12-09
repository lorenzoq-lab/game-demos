// The practice table's scripts through the game's own rules: each deals
// exactly its boards and lands the result its lesson or scenario promises,
// with no chips beyond the practice balance.
import { describe, expect, it } from "vitest";
import { BONUS, RULES } from "../rules/config";
import type { PresentationId } from "../rules/slots";
import type { SlotsView } from "../rules/view";
import { createPracticeTable, practiceBalance } from "./practice";
import {
  demoScripts,
  regularWinExamples,
  tutorialBet,
  tutorialBoards,
  type DemoStep,
} from "./scripts";

/** Plays one paid spin and everything it leads to, as the controller would. */
function play(
  boards: Parameters<ReturnType<typeof createPracticeTable>["load"]>[0],
  bet: number
) {
  const table = createPracticeTable(() => {});
  table.load(boards);
  const results: NonNullable<SlotsView["last"]>[] = [];
  const spin = (amount?: number) => {
    void table.act(
      amount === undefined ? { type: "spin" } : { type: "spin", amount }
    );
    void table.act({ type: "settle" });
    results.push(table.view().last!);
  };
  spin(bet);
  for (let guard = 0; guard < 100; guard += 1) {
    const view = table.view();
    if (view.freeSpins && view.freeSpins.phase !== "completed") spin();
    else if (view.freeSpins) void table.act({ type: "continue" });
    else if (view.bonus?.phase === "selecting")
      void table.act({
        type: "pick",
        spot: String(view.bonus.selections.length),
      });
    else if (view.bonus) void table.act({ type: "continue" });
    else break;
  }
  table.close();
  return { table, results, view: table.view() };
}

const presentations = (
  results: { outcome: { presentationId: PresentationId } }[]
) => results.map((result) => result.outcome.presentationId);

describe("sprint-royale practice table", () => {
  it("deals each tutorial lesson's boards exactly, with the lesson's results", () => {
    const spin = play(tutorialBoards.spin!, tutorialBet);
    expect(spin.table.unused()).toBe(0);
    expect(presentations(spin.results)).toEqual(["base"]);
    expect(spin.table.balance()).toBe(practiceBalance - tutorialBet);

    const win = play(tutorialBoards.win!, tutorialBet);
    expect(win.results[0]!.outcome.wins).toMatchObject([{ count: 3 }]);

    const wild = play(tutorialBoards.wild!, tutorialBet);
    expect(wild.results[0]!.result[1]![0]).toBe("wild");
    expect(wild.results[0]!.outcome.wins).toMatchObject([{ count: 3 }]);

    const free = play(tutorialBoards["free-spins"]!, tutorialBet);
    expect(free.table.unused()).toBe(0);
    expect(free.results).toHaveLength(1 + RULES.freeSpinCount);
    expect(free.results[0]!.outcome).toMatchObject({
      presentationId: "free-spins",
      freeSpinCount: RULES.freeSpinCount,
    });
    expect(free.results[1]!.outcome.presentationId).toBe("winning");

    const bonus = play(tutorialBoards.bonus!, tutorialBet);
    expect(bonus.results[0]!.outcome.presentationId).toBe("bonus");
    // The flags stay in their listed order: the picks show the first three.
    expect(bonus.view.last?.id).toBe(bonus.results[0]!.id);
    const picked = BONUS.rewards.slice(0, BONUS.selections);
    expect(bonus.table.balance()).toBe(
      practiceBalance -
        tutorialBet +
        picked.reduce((sum, m) => sum + Math.round((tutorialBet / 3) * m), 0)
    );
  });

  it("lands each regular win example on its match length", () => {
    for (const count of [3, 4, 5] as const) {
      const { results } = play([regularWinExamples[count]], tutorialBet);
      expect(results[0]!.outcome.wins).toMatchObject([
        { count, symbol: "trophy" },
      ]);
    }
  });

  it("runs each testing tool scenario to its promised result", () => {
    const expected: Record<DemoStep, PresentationId> = {
      base: "base",
      regular: "winning",
      "match-3": "winning",
      "match-4": "winning",
      "match-5": "winning",
      big: "big-win",
      "free-spins": "free-spins",
      bonus: "bonus",
    };
    for (const [step, script] of Object.entries(demoScripts) as [
      DemoStep,
      (typeof demoScripts)[DemoStep],
    ][]) {
      const run = play(script.boards, script.bet);
      expect(run.table.unused(), step).toBe(0);
      expect(run.results[0]!.outcome.presentationId, step).toBe(expected[step]);
    }
    const free = play(
      demoScripts["free-spins"].boards,
      demoScripts["free-spins"].bet
    );
    // A win and a retrigger among the fifteen Free Spins.
    expect(free.results).toHaveLength(
      1 + RULES.freeSpinCount + RULES.freeSpinRetriggerCount
    );
    expect(free.results[2]!.outcome).toMatchObject({
      freeSpinsActivated: true,
      freeSpinCount: RULES.freeSpinRetriggerCount,
    });
  });

  it("deals a board that wins nothing once its script runs out", () => {
    const run = play([], RULES.minimumBet);
    expect(run.results[0]!.outcome).toMatchObject({
      presentationId: "base",
      totalWin: 0,
    });
  });

  it("refuses what only the real table does, and can end Free Spins between spins", () => {
    const table = createPracticeTable(() => {});
    void table.act({ type: "leave" });
    expect(table.view().yourSeat).toBe(0);
    table.load(tutorialBoards["free-spins"]!);
    void table.act({ type: "spin", amount: tutorialBet });
    expect(table.endFreeSpins()).toBe(false); // the trigger is still in play
    void table.act({ type: "settle" });
    expect(table.view().freeSpins?.remaining).toBe(RULES.freeSpinCount);
    expect(table.endFreeSpins()).toBe(true);
    expect(table.view().freeSpins).toBeNull();
    table.close();
  });
});
