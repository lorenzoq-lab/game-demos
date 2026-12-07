// Sprint Royale's mathematics, with slots-demo's engine tests and numbers
// (its cents are chips here, one for one).
import { describe, expect, it } from "vitest";
import {
  BONUS,
  OPENING_REELS,
  PAYLINES,
  PAYOUT_GROUPS,
  PAYTABLE,
  RULES,
  SYMBOL_WEIGHTS,
} from "./config";
import {
  bonusAward,
  canSpin,
  changeBet,
  drawResult,
  evaluateWins,
  shuffleBonusBoard,
  symbolAt,
  type ReelResult,
} from "./slots";
import { SYMBOL_IDS, type SymbolId } from "./symbols";
import { drawFor, matrix, scripted } from "./testing";

const losing = OPENING_REELS as unknown as ReelResult;
const boardWithTop = (top: readonly SymbolId[]): ReelResult =>
  matrix([
    top,
    ["shoes", "wild", "medal", "shoes", "bonus"],
    ["cap", "energy-drink", "medal", "stopwatch", "shoes"],
  ]);
const plain = (row: readonly SymbolId[]): ReelResult =>
  matrix([
    row,
    ["cap", "bib", "cap", "bib", "cap"],
    ["bottle", "shoes", "bottle", "shoes", "bottle"],
  ]);

describe("the draw", () => {
  it("is 5×3, takes fifteen weighted draws and honours every weight interval", () => {
    const rng = scripted([losing], losing);
    expect(drawResult(rng)).toEqual(losing);
    expect(rng.draws()).toBe(15);
    let start = 0;
    for (const [id, weight] of Object.entries(SYMBOL_WEIGHTS)) {
      expect(symbolAt(start)).toBe(id);
      expect(symbolAt(start + weight - 1)).toBe(id);
      expect(drawFor(id as SymbolId)).toBe(start);
      start += weight;
    }
    expect(start).toBe(94);
    expect(() => symbolAt(94)).toThrow();
  });
});

describe("the paytable", () => {
  it("lists every paying symbol once, on three horizontal lines", () => {
    const grouped = PAYOUT_GROUPS.flatMap((group) => group.symbols);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual(Object.keys(PAYTABLE).sort());
    expect([...SYMBOL_IDS].sort()).toEqual(Object.keys(SYMBOL_WEIGHTS).sort());
    expect(PAYLINES.map((line) => line.rows)).toEqual([
      [0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1],
      [2, 2, 2, 2, 2],
    ]);
    expect("scatter" in PAYTABLE).toBe(false);
    expect("bonus" in PAYTABLE).toBe(false);
  });

  it("pays every entry's exact prefix at every bet level", () => {
    for (const [symbol, awards] of Object.entries(PAYTABLE))
      for (const count of [3, 4, 5] as const) {
        const top = Array.from({ length: 5 }, (_, i) =>
          i < count ? (symbol as SymbolId) : "scatter"
        );
        for (const bet of RULES.betLevels) {
          const result = evaluateWins(boardWithTop(top), bet);
          expect(result.wins).toHaveLength(1);
          expect(result.totalWin).toBe(Math.round((bet * awards[count]) / 3));
          expect(result.wins[0]!.count).toBe(count);
        }
      }
  });

  it("keeps every multiplier for bets between the levels", () => {
    for (const bet of [101, 237, 1234, 10001, 999999999])
      for (const [symbol, table] of Object.entries(PAYTABLE))
        for (const count of [3, 4, 5] as const) {
          const row = [
            ...Array<SymbolId>(count).fill(symbol as SymbolId),
            ...Array<SymbolId>(5 - count).fill("scatter"),
          ];
          expect(evaluateWins(plain(row), bet).totalWin).toBe(
            Math.round((bet * table[count]) / 3)
          );
        }
  });
});

describe("line wins", () => {
  it("lets Wild stand in at every position of every regular match, paying once", () => {
    for (const symbol of Object.keys(PAYTABLE).filter((id) => id !== "wild"))
      for (const count of [3, 4, 5] as const)
        for (let position = 0; position < count; position += 1) {
          const row = Array.from({ length: 5 }, (_, i) =>
            i < count ? (symbol as SymbolId) : "scatter"
          );
          row[position] = "wild";
          const result = evaluateWins(boardWithTop(row), 200);
          expect(result.wins).toHaveLength(1);
          expect(result.totalWin).toBe(
            Math.round((200 * PAYTABLE[symbol as "trophy"][count]) / 3)
          );
          expect(result.wins[0]!.count).toBe(count);
        }
  });

  it("never lets Wild stand in for Scatter or Bonus, or count towards them", () => {
    for (const id of ["scatter", "bonus"] as const) {
      const rows: SymbolId[][] = [
        [id, "wild", id, "cap", "bib"],
        ["cap", "bib", "cap", "bib", "cap"],
        ["bottle", "shoes", "bottle", "shoes", "bottle"],
      ];
      const result = evaluateWins(matrix(rows), 200);
      expect(result.totalWin).toBe(0);
      expect(result.bonusActivated).toBe(false);
      expect(result.freeSpinsActivated).toBe(false);
      rows[0]![1] = id;
      const activated = evaluateWins(matrix(rows), 200);
      expect(activated.totalWin).toBe(0);
      expect(activated.bonusActivated).toBe(id === "bonus");
      expect(activated.freeSpinsActivated).toBe(id === "scatter");
    }
  });

  it("pays only the best reading of a leading run of Wilds", () => {
    const trophy = evaluateWins(
      boardWithTop(["wild", "wild", "wild", "trophy", "trophy"]),
      200
    );
    expect(trophy.wins.map((w) => [w.symbol, w.amount])).toEqual([
      ["trophy", 667],
    ]);
    const cap = evaluateWins(
      boardWithTop(["wild", "wild", "wild", "cap", "cap"]),
      200
    );
    expect(cap.wins.map((w) => [w.symbol, w.amount])).toEqual([["wild", 333]]);
  });

  it("pays three lines on the Line Bet, each rounded, and adds them up", () => {
    const board = matrix([
      Array<SymbolId>(5).fill("trophy"),
      Array<SymbolId>(5).fill("medal"),
      Array<SymbolId>(5).fill("cap"),
    ]);
    for (const bet of RULES.betLevels) {
      const result = evaluateWins(board, bet);
      expect(result.wins.map((w) => w.amount)).toEqual(
        [10, 6, 2].map((m) => Math.round((bet * m) / 3))
      );
      expect(result.totalWin).toBe(6 * bet);
      expect(result.presentationId).toBe("winning");
    }
  });

  it("needs three in a row from the left", () => {
    expect(evaluateWins(losing, 200).totalWin).toBe(0);
    expect(
      evaluateWins(
        boardWithTop(["cap", "bib", "trophy", "trophy", "trophy"]),
        200
      ).totalWin
    ).toBe(0);
    expect(
      evaluateWins(
        boardWithTop(["trophy", "trophy", "cap", "trophy", "trophy"]),
        200
      ).totalWin
    ).toBe(0);
  });

  it("pays the longest prefix once and returns its exact cells", () => {
    const result = evaluateWins(
      boardWithTop(["trophy", "wild", "trophy", "cap", "bottle"]),
      200
    );
    expect(result.totalWin).toBe(133);
    expect(result.highlights).toEqual([
      { reel: 0, row: 0 },
      { reel: 1, row: 0 },
      { reel: 2, row: 0 },
    ]);
    expect(
      evaluateWins(boardWithTop(Array<SymbolId>(5).fill("trophy")), 200)
        .totalWin
    ).toBe(667);
    const wild = evaluateWins(
      boardWithTop(Array<SymbolId>(5).fill("wild")),
      200
    );
    expect(wild.wins).toHaveLength(1);
    expect(wild.totalWin).toBe(3333);
  });

  it("adds several lines, and never pays one shape twice", () => {
    const board = matrix([
      Array<SymbolId>(5).fill("trophy"),
      ["cap", "cap", "cap", "bib", "shoes"],
      Array<SymbolId>(5).fill("bottle"),
    ]);
    const result = evaluateWins(board, 200);
    expect(result.wins).toHaveLength(3);
    expect(result.totalWin).toBe(900);
    expect(result.highlights).toHaveLength(13);
    expect(
      evaluateWins(board, 200, [
        { id: "top", rows: [0, 0, 0, 0, 0] },
        { id: "middle", rows: [0, 0, 0, 0, 0] },
      ]).totalWin
    ).toBe(667);
  });

  it("refuses a bet out of range or a line off the grid", () => {
    expect(() => evaluateWins(losing, 99)).toThrow();
    expect(() => evaluateWins(losing, 200.5)).toThrow();
    expect(() =>
      evaluateWins(losing, 100, [{ id: "top", rows: [0, 0, 9, 0, 0] }])
    ).toThrow();
  });
});

describe("presentations", () => {
  it("makes a Big Win from ten times the bet, inclusive", () => {
    const wildFour: SymbolId[] = ["wild", "wild", "wild", "wild", "cap"];
    const big = evaluateWins(
      matrix([wildFour, wildFour, ["cap", "bib", "shoes", "medal", "trophy"]]),
      200
    );
    expect(big.totalWin).toBe(2000);
    expect(big.presentationId).toBe("big-win");
    expect(
      evaluateWins(
        boardWithTop(["trophy", "trophy", "trophy", "cap", "bib"]),
        200
      ).presentationId
    ).toBe("winning");
  });

  it("puts Bonus before Free Spins, pays nothing for either, and keeps line wins", () => {
    const bonus = evaluateWins(
      boardWithTop(["bonus", "bonus", "bonus", "cap", "bib"]),
      200
    );
    expect([bonus.presentationId, bonus.totalWin]).toEqual(["bonus", 0]);
    const free = evaluateWins(
      boardWithTop(["scatter", "scatter", "scatter", "cap", "bib"]),
      200
    );
    expect([free.presentationId, free.freeSpinCount, free.totalWin]).toEqual([
      "free-spins",
      10,
      0,
    ]);
    const both = evaluateWins(
      matrix([
        Array<SymbolId>(5).fill("bonus"),
        Array<SymbolId>(5).fill("scatter"),
        Array<SymbolId>(5).fill("wild"),
      ]),
      200
    );
    expect(both.totalWin).toBe(3333);
    expect(both.presentationId).toBe("bonus");
    expect(both.bonusActivated && both.freeSpinsActivated).toBe(true);
  });
});

describe("bets", () => {
  it("steps through the levels and checks the balance", () => {
    expect(changeBet(200, 1)).toBe(500);
    expect(changeBet(200, -1)).toBe(100);
    expect(changeBet(100, -1)).toBe(100);
    expect(changeBet(10000, 1)).toBe(15000);
    expect(changeBet(237, 1)).toBe(500);
    expect(changeBet(237, -1)).toBe(200);
    expect(canSpin(200, 200)).toBe(true);
    expect(canSpin(199, 200)).toBe(false);
    expect(canSpin(1000, 250)).toBe(true);
    expect(canSpin(1000.5, 200)).toBe(false);
    expect(canSpin(1000, 99)).toBe(false);
  });
});

describe("Sprint Finish", () => {
  it("shuffles the rewards once with four draws", () => {
    expect(BONUS.rewards).toEqual([1, 2, 3, 4, 5]);
    expect(BONUS.selections).toBe(3);
    let draws = 0;
    const board = shuffleBonusBoard({
      int: () => {
        draws += 1;
        return 0;
      },
    });
    expect(board).toEqual([2, 3, 4, 5, 1]);
    expect(draws).toBe(4);
  });

  it("rounds each award after multiplying the unrounded Line Bet", () => {
    for (const bet of RULES.betLevels)
      for (const multiplier of BONUS.rewards)
        expect(bonusAward(bet, multiplier)).toBe(
          Math.round((bet * multiplier) / 3)
        );
    expect(bonusAward(200, 5)).toBe(333);
    expect(bonusAward(100, 1)).toBe(33);
  });
});
