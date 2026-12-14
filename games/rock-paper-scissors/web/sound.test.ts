// Bato Bato Pick's sounds (rock-paper-scissors): which cue the match calls for
// as it moves on (the timer's ticks, a round revealed, the match's end), and
// which a button asks for. The sounds themselves are the browser's to play.
import { describe, expect, it } from "vitest";
import type { GameView, RevealView } from "../rules/view";
import { buttonCue, cuesFor, endCue, momentOf, type Moment } from "./sound";

const reveal = (round: number, loser: number | null): RevealView => ({
  round,
  cards: ["rock", "scissors"],
  autoPicked: [false, false],
  loser,
});

const game = (over: Partial<GameView> = {}): GameView => ({
  no: 1,
  sides: [
    { name: "Me", avatar: "circle", ai: false },
    { name: "Ada", avatar: "triangle", ai: false },
  ],
  yourSide: 0,
  stakes: [500, 500],
  phase: "in_round",
  hearts: [3, 3],
  heartsMax: 3,
  round: {
    number: 1,
    opensAt: 1_000,
    deadline: 11_000,
    locked: [false, false],
    yourPick: null,
  },
  lastRound: null,
  history: [],
  reason: null,
  winner: null,
  yourPayout: null,
  ...over,
});

const none: Moment = { match: null, ended: false, reveal: null, second: null };

describe("the round's timer", () => {
  it("counts whole seconds only while it runs", () => {
    expect(momentOf(game(), 500).second).toBeNull();
    expect(momentOf(game(), 1_000).second).toBe(10);
    expect(momentOf(game(), 2_400).second).toBe(9);
    expect(momentOf(game(), 10_999).second).toBe(1);
    expect(momentOf(game(), 11_000).second).toBeNull();
    expect(momentOf(null, 5_000)).toEqual(none);
  });

  it("ticks once a second, and tocks in the last three", () => {
    const g = game();
    const at = (now: number) => momentOf(g, now);
    expect(cuesFor(at(1_000), at(1_200), g)).toEqual([]);
    expect(cuesFor(at(1_900), at(2_100), g)).toEqual(["tick"]);
    expect(cuesFor(at(7_900), at(8_100), g)).toEqual(["tock"]);
    expect(cuesFor(at(500), at(1_000), g)).toEqual(["tick"]);
  });

  it("stays quiet while the last round's reveal shows", () => {
    const g = game({
      lastRound: reveal(1, 1),
      round: { ...game().round!, number: 2, opensAt: 3_000, deadline: 13_000 },
    });
    expect(momentOf(g, 2_000).second).toBeNull();
  });
});

describe("a round revealed", () => {
  it("is won, lost or tied from the viewer's side", () => {
    const before = momentOf(game(), 5_000);
    const won = game({ lastRound: reveal(1, 1) });
    expect(cuesFor(before, momentOf(won, 5_000), won)).toContain("roundWon");
    const lost = game({ lastRound: reveal(1, 0) });
    expect(cuesFor(before, momentOf(lost, 5_000), lost)).toContain("roundLost");
    const tie = game({ lastRound: reveal(1, null) });
    expect(cuesFor(before, momentOf(tie, 5_000), tie)).toContain("roundTie");
    const theirs = game({ yourSide: 1, lastRound: reveal(1, 1) });
    expect(cuesFor(before, momentOf(theirs, 5_000), theirs)).toContain(
      "roundLost"
    );
  });

  it("plays once, not on every look at it", () => {
    const g = game({ lastRound: reveal(1, 1), round: null });
    expect(cuesFor(momentOf(g, 5_000), momentOf(g, 5_250), g)).toEqual([]);
  });
});

describe("the match's end", () => {
  const ended = (over: Partial<GameView>) =>
    game({ phase: "ended", round: null, lastRound: reveal(3, 1), ...over });

  it("is won, lost or refunded, alone over its last round", () => {
    const before = momentOf(game(), 5_000);
    const won = ended({ winner: 0, yourPayout: 1_000 });
    expect(cuesFor(before, momentOf(won, 5_000), won)).toEqual(["matchWon"]);
    const lost = ended({ winner: 1, yourPayout: 0 });
    expect(cuesFor(before, momentOf(lost, 5_000), lost)).toEqual(["matchLost"]);
    expect(endCue(ended({ winner: null, yourPayout: 500 }))).toBe("refund");
  });

  it("plays once", () => {
    const g = ended({ winner: 0, yourPayout: 1_000 });
    expect(cuesFor(momentOf(g, 5_000), momentOf(g, 9_000), g)).toEqual([]);
  });

  it("is silent for a match the viewer only watches", () => {
    const g = ended({ yourSide: -1, winner: 0, yourPayout: null });
    expect(cuesFor(none, momentOf(g, 5_000), g)).toEqual([]);
  });
});

describe("buttons", () => {
  it("tok, unless they ask for the heavy thump or the card's swish", () => {
    expect(buttonCue(undefined)).toBe("click");
    expect(buttonCue("heavy")).toBe("heavy");
    expect(buttonCue("card")).toBe("card");
    expect(buttonCue("anything")).toBe("click");
  });
});
