// The table around the matches: guest profiles, the quick-match queue, lobby
// challenges, the AI, payouts, refunds and leaving.
import type { ChipEvent } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import type { Card } from "./cards";
import {
  AI_THINK_MS,
  applyAction,
  busyWith,
  createState,
  lastGameOf,
  RESIDENT_AI,
  runningGameOf,
  seatedPlayers,
  tickState,
  type RpsAction,
  type RpsState,
} from "./engine";
import { MATCH_INTRO_MS } from "./match";
import {
  CHALLENGE_TTL_MS,
  kindOf,
  stakesOf,
  tableFor,
  TABLES,
  TIER_STAKES,
  TIERS,
  tierOf,
} from "./tables";
import { sequenceRng } from "./test-rng";

// The mechanics are played at Deep Waters' tables, whose stakes (500 to
// 1,500, queues at 500, 1,000 and 1,500) are the prototype's; each roster's
// own stakes are checked in "each roster's stakes".
const QUICK = "rock-paper-scissors-quick-water-1";
const LOBBY = "rock-paper-scissors-lobby-water-1";
const AI = "rock-paper-scissors-ai-water-1";
// sequenceRng values: 0 = rock, 1 = paper, 2 = scissors
const rng = sequenceRng([0]);

function act(
  state: RpsState,
  action: RpsAction,
  now = 0
): { state: RpsState; events: ChipEvent[] } {
  const result = applyAction(state, action, rng, now);
  if (!result.ok) throw new Error(result.error);
  return result;
}

function refused(state: RpsState, action: RpsAction, now = 0): string {
  const result = applyAction(state, action, rng, now);
  if (result.ok) throw new Error("expected a refusal");
  return result.error;
}

const sit = (playerId: string, seat: number, name = `${playerId}_name`) =>
  ({
    type: "sit",
    playerId,
    seat,
    profile: { name, avatar: "circle" },
  }) as const;

const pick = (playerId: string, card: Card): RpsAction => ({
  type: "pick",
  playerId,
  card,
});

function seated(id: string, players: string[]): RpsState {
  return players.reduce((s, p, i) => act(s, sit(p, i)).state, createState(id));
}

/**
 * The table's clock at the moment `player`'s round reveals: once both are
 * locked in, the reveal is held a moment (the match's lockedMs).
 */
function reveal(
  state: RpsState,
  player: string
): { state: RpsState; events: ChipEvent[] } {
  const m = runningGameOf(state, player)!.match;
  if (m.phase !== "in_round") throw new Error("no round to reveal");
  expect(m.round.picks.p1 !== null && m.round.picks.p2 !== null).toBe(true);
  return tickState(state, rng, m.round.resolveAt)!;
}

/** Plays a running match out: `winner` always rock, the other scissors. */
function playOut(
  state: RpsState,
  winner: string,
  loser: string
): { state: RpsState; events: ChipEvent[] } {
  let s = state;
  let events: ChipEvent[] = [];
  for (let guard = 0; guard < 10; guard++) {
    const game = runningGameOf(s, winner);
    if (!game || game.match.phase !== "in_round") break;
    const at = game.match.round.opensAt;
    s = act(s, pick(winner, "rock"), at).state;
    s = act(s, pick(loser, "scissors"), at).state;
    ({ state: s, events } = reveal(s, winner));
  }
  return { state: s, events };
}

describe("tables", () => {
  it("reads each table's kind from its id", () => {
    expect(kindOf(QUICK)).toBe("quick");
    expect(kindOf(LOBBY)).toBe("lobby");
    expect(kindOf(AI)).toBe("ai");
    expect(() => kindOf("rock-paper-scissors-500-1")).toThrow(RangeError);
    for (const { id } of TABLES) expect(() => createState(id)).not.toThrow();
    expect(createState(QUICK).seats).toHaveLength(16);
    expect(createState(LOBBY).seats).toHaveLength(8);
    expect(createState(AI).seats).toHaveLength(1);
  });

  it("stand in the five tiers, each past the village in its skin", () => {
    expect(tierOf("rock-paper-scissors-quick-1")).toBe("forest");
    const sea = TABLES.filter(({ id }) => tierOf(id) === "water");
    expect(sea.map(({ id }) => kindOf(id)).sort()).toEqual([
      "ai",
      "lobby",
      "quick",
    ]);
    for (const table of sea) expect(table.skin).toBe("deep-waters");
    expect(tableFor("water", "lobby")).toBe(
      "rock-paper-scissors-lobby-water-1"
    );
    expect(tableFor("forest", "ai")).toBe("rock-paper-scissors-ai-1");
    const hexes = TABLES.filter(({ id }) => tierOf(id) === "hex");
    expect(hexes.map(({ id }) => kindOf(id)).sort()).toEqual([
      "ai",
      "lobby",
      "quick",
    ]);
    for (const table of hexes) expect(table.skin).toBe("nightmares-hexes");
    expect(tableFor("hex", "quick")).toBe("rock-paper-scissors-quick-hex-1");
    const jungle = TABLES.filter(({ id }) => tierOf(id) === "visayan");
    expect(jungle).toHaveLength(3);
    for (const table of jungle) expect(table.skin).toBe("visayan-terrors");
    expect(tableFor("visayan", "ai")).toBe("rock-paper-scissors-ai-visayan-1");
    expect(TABLES.filter(({ id }) => tierOf(id) === "pantheon")).toHaveLength(
      3
    );
    expect(tableFor("pantheon", "quick")).toBe(
      "rock-paper-scissors-quick-pantheon-1"
    );
    // the game's page still joins the village's quick match first
    expect(TABLES[0]!.id).toBe("rock-paper-scissors-quick-1");
  });
});

describe("each roster's stakes", () => {
  const play = (tableId: string, amount: number) =>
    applyAction(
      seated(tableId, ["me"]),
      { type: "play", playerId: "me", amount },
      rng,
      0
    ).ok;
  const dare = (tableId: string, amount: number) =>
    applyAction(
      seated(tableId, ["a", "b"]),
      { type: "challenge", playerId: "a", seat: 1, amount, hearts: 3 },
      rng,
      0
    ).ok;

  it("are what Roster Select promises: under 500, 500 to 1,500 and so on up", () => {
    expect(TIER_STAKES.forest.max).toBeLessThan(500);
    expect([TIER_STAKES.water.min, TIER_STAKES.water.max]).toEqual([
      500, 1_500,
    ]);
    expect([TIER_STAKES.hex.min, TIER_STAKES.hex.max]).toEqual([1_500, 3_000]);
    expect([TIER_STAKES.visayan.min, TIER_STAKES.visayan.max]).toEqual([
      3_000, 6_000,
    ]);
    expect([TIER_STAKES.pantheon.min, TIER_STAKES.pantheon.max]).toEqual([
      6_000,
      null,
    ]);
    for (const tier of TIERS) {
      const { min, max, queue } = TIER_STAKES[tier];
      for (const stake of queue) {
        expect(stake).toBeGreaterThanOrEqual(min);
        if (max !== null) expect(stake).toBeLessThanOrEqual(max);
      }
    }
  });

  it("hold every table: wagers and challenges from the least to the most, in steps", () => {
    for (const tier of TIERS) {
      const { min, max, step } = TIER_STAKES[tier];
      const ai = tableFor(tier, "ai");
      const lobby = tableFor(tier, "lobby");
      expect(play(ai, min)).toBe(true);
      expect(play(ai, min - step)).toBe(false);
      expect(play(ai, min + step / 2)).toBe(false);
      expect(dare(lobby, min)).toBe(true);
      expect(dare(lobby, min - step)).toBe(false);
      if (max !== null) {
        expect(play(ai, max)).toBe(true);
        expect(play(ai, max + step)).toBe(false);
        expect(dare(lobby, max)).toBe(true);
        expect(dare(lobby, max + step)).toBe(false);
      }
    }
  });

  it("have no limit at Kaptan's Court but the player's chips", () => {
    expect(play(tableFor("pantheon", "ai"), 100_000)).toBe(true);
    expect(dare(tableFor("pantheon", "lobby"), 250_000)).toBe(true);
  });

  it("give each quick match its roster's queues, and only those", () => {
    for (const tier of TIERS) {
      const quick = tableFor(tier, "quick");
      for (const amount of stakesOf(quick).queue)
        expect(
          applyAction(
            seated(quick, ["a"]),
            { type: "queue", playerId: "a", amount },
            rng,
            0
          ).ok
        ).toBe(true);
    }
    expect(
      refused(seated(tableFor("forest", "quick"), ["a"]), {
        type: "queue",
        playerId: "a",
        amount: 500,
      })
    ).toBe("no queue at that stake");
  });
});

describe("guest profiles", () => {
  it("seats a guest with the name and avatar they signed up with", () => {
    const s = act(createState(LOBBY), sit("a", 3, "SwiftOtter42")).state;
    expect(s.seats[3]).toBe("a");
    expect(s.profiles.a).toEqual({ name: "SwiftOtter42", avatar: "circle" });
  });

  it("refuses bad names and a name already at the table", () => {
    expect(refused(createState(LOBBY), sit("a", 0, "no"))).toContain("3 to 20");
    expect(refused(createState(LOBBY), sit("a", 0, "has space"))).toContain(
      "letters"
    );
    const s = act(createState(LOBBY), sit("a", 0, "Ada")).state;
    expect(refused(s, sit("b", 1, "ada"))).toBe(
      "someone at this table has that name"
    );
  });

  it("asks for a seat before anything else", () => {
    expect(
      refused(createState(QUICK), { type: "queue", playerId: "a", amount: 500 })
    ).toBe("take a seat first");
  });
});

describe("quick match", () => {
  it("takes the stake to queue and pairs two players at the same stake", () => {
    let s = seated(QUICK, ["a", "b", "c"]);
    const a = act(s, { type: "queue", playerId: "a", amount: 500 });
    expect(a.events).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 500, reason: "stake" },
    ]);
    expect(busyWith(a.state, "a")).toBe("queued");
    // A different stake waits in its own queue.
    s = act(a.state, { type: "queue", playerId: "c", amount: 1000 }).state;
    expect(runningGameOf(s, "c")).toBeUndefined();
    s = act(s, { type: "queue", playerId: "b", amount: 500 }, 7).state;
    const game = runningGameOf(s, "b")!;
    expect(game.players).toEqual(["a", "b"]);
    expect(game.match.phase === "in_round" && game.match.round.opensAt).toBe(
      7 + MATCH_INTRO_MS
    );
    expect(s.queue).toEqual([{ playerId: "c", stake: 1000 }]);
  });

  it("refuses a stake with no queue, and a second queue spot", () => {
    const s = seated(QUICK, ["a"]);
    expect(refused(s, { type: "queue", playerId: "a", amount: 700 })).toBe(
      "no queue at that stake"
    );
    const q = act(s, { type: "queue", playerId: "a", amount: 500 }).state;
    expect(refused(q, { type: "queue", playerId: "a", amount: 1000 })).toBe(
      "you are already waiting for a match"
    );
  });

  it("gives the stake back on leaving the queue or the table", () => {
    const q = act(seated(QUICK, ["a"]), {
      type: "queue",
      playerId: "a",
      amount: 1500,
    }).state;
    const back = {
      type: "chipsPaid",
      playerId: "a",
      amount: 1500,
      reason: "refund",
    };
    expect(act(q, { type: "unqueue", playerId: "a" }).events).toEqual([back]);
    const left = act(q, { type: "leave", playerId: "a" });
    expect(left.events).toEqual([back]);
    expect(left.state.seats[0]).toBeNull();
    expect(left.state.profiles.a).toBeUndefined();
  });

  it("pays the winner both stakes and keeps the result", () => {
    let s = seated(QUICK, ["a", "b"]);
    s = act(s, { type: "queue", playerId: "a", amount: 1000 }).state;
    s = act(s, { type: "queue", playerId: "b", amount: 1000 }).state;
    expect(refused(s, { type: "leave", playerId: "a" })).toBe(
      "finish your match first"
    );
    const { state, events } = playOut(s, "b", "a");
    expect(events).toEqual([
      { type: "chipsPaid", playerId: "b", amount: 2000, reason: "win" },
    ]);
    expect(lastGameOf(state, "a")).toMatchObject({
      winner: 1,
      payouts: { a: 0, b: 2000 },
    });
    expect(busyWith(state, "a")).toBeNull();
  });

  it("keeps the match's rounds for its history", () => {
    let s = seated(QUICK, ["a", "b"]);
    s = act(s, { type: "queue", playerId: "a", amount: 500 }).state;
    s = act(s, { type: "queue", playerId: "b", amount: 500 }).state;
    expect(runningGameOf(s, "a")!.rounds).toEqual([]);
    const { state } = playOut(s, "b", "a");
    const rounds = lastGameOf(state, "a")!.rounds;
    expect(rounds.map((r) => r.round)).toEqual([1, 2, 3]);
    expect(rounds[0]).toEqual({
      round: 1,
      cards: { p1: "scissors", p2: "rock" },
      autoPicked: { p1: false, p2: false },
      loser: "p1",
    });
  });

  it("runs several matches at once", () => {
    let s = seated(QUICK, ["a", "b", "c", "d"]);
    for (const p of ["a", "b"])
      s = act(s, { type: "queue", playerId: p, amount: 500 }).state;
    for (const p of ["c", "d"])
      s = act(s, { type: "queue", playerId: p, amount: 1500 }).state;
    expect(s.games.filter((g) => g.match.phase === "in_round")).toHaveLength(2);
    const done = playOut(s, "c", "d");
    expect(done.events[0]).toMatchObject({ playerId: "c", amount: 3000 });
    expect(runningGameOf(done.state, "a")).toBeDefined();
  });
});

describe("the resident AI", () => {
  const challengeAi = (from: string, s: RpsState, amount = 500, hearts = 3) =>
    ({
      type: "challenge",
      playerId: from,
      seat: s.seats.indexOf(RESIDENT_AI),
      amount,
      hearts,
    }) as const;

  it("sits in the last seat of the quick-match and lobby tables only", () => {
    expect(createState(QUICK).seats.at(-1)).toBe(RESIDENT_AI);
    expect(createState(LOBBY).seats.at(-1)).toBe(RESIDENT_AI);
    expect(createState(AI).seats).toEqual([null]);
    // the service never stands it up or names it: it is no guest
    expect(seatedPlayers(seated(LOBBY, ["a"]))).toEqual(["a"]);
    expect(refused(createState(LOBBY), sit("x", 7))).toBe("that seat is taken");
  });

  it("accepts a challenge at once, and the house matches the stake", () => {
    const s = seated(LOBBY, ["a"]);
    const sent = act(s, challengeAi("a", s, 500, 4), 1_000);
    expect(sent.events).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 500, reason: "stake" },
    ]);
    expect(sent.state.challenges).toEqual([]);
    const game = runningGameOf(sent.state, "a")!;
    expect(game.players).toEqual(["a", null]);
    expect(game.stakes).toEqual([500, 0]);
    expect(game.match.phase === "in_round" && game.match.hearts).toEqual({
      p1: 4,
      p2: 4,
    });
    // the AI picks a moment into each round; "a" always wins with rock
    let st = sent.state;
    let events: ChipEvent[] = [];
    for (let guard = 0; guard < 10; guard++) {
      const m = runningGameOf(st, "a")?.match;
      if (!m || m.phase !== "in_round") break;
      st = act(st, pick("a", "rock"), m.round.opensAt).state;
      st = tickState(
        st,
        sequenceRng([2]),
        m.round.opensAt + AI_THINK_MS
      )!.state;
      ({ state: st, events } = reveal(st, "a"));
    }
    expect(events).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 1000, reason: "win" },
    ]);
  });

  it("plays any number of challengers at once, at the quick-match table too", () => {
    let s = seated(QUICK, ["a", "b"]);
    s = act(s, challengeAi("a", s)).state;
    s = act(s, challengeAi("b", s)).state;
    expect(runningGameOf(s, "a")).toBeDefined();
    expect(runningGameOf(s, "b")).toBeDefined();
    expect(busyWith(s, RESIDENT_AI)).toBeNull();
  });

  it("checks the stake and hearts as for anyone, and never acts itself", () => {
    const s = seated(LOBBY, ["a"]);
    expect(refused(s, challengeAi("a", s, 450))).toContain("500 to 1500");
    expect(refused(s, challengeAi("a", s, 500, 9))).toContain("hearts");
    expect(refused(s, { type: "leave", playerId: RESIDENT_AI })).toBe(
      "the AI's seat is its own"
    );
  });

  it("drops the challenges made to its challenger, giving their stakes back", () => {
    let s = seated(LOBBY, ["a", "b"]);
    s = act(s, {
      type: "challenge",
      playerId: "b",
      seat: 0,
      amount: 600,
      hearts: 3,
    }).state;
    const sent = act(s, challengeAi("a", s));
    expect(sent.state.challenges).toEqual([]);
    expect(sent.events).toContainEqual({
      type: "chipsPaid",
      playerId: "b",
      amount: 600,
      reason: "refund",
    });
  });
});

describe("lobby challenges", () => {
  const challenge = (from: string, seat: number, amount = 600, hearts = 4) =>
    ({ type: "challenge", playerId: from, seat, amount, hearts }) as const;

  it("takes the challenger's stake, then the other's on accepting", () => {
    let s = seated(LOBBY, ["a", "b"]);
    const sent = act(s, challenge("a", 1));
    expect(sent.events).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 600, reason: "stake" },
    ]);
    s = sent.state;
    const accepted = act(s, { type: "accept", playerId: "b", seat: 0 });
    expect(accepted.events).toEqual([
      { type: "chipsCommitted", playerId: "b", amount: 600, reason: "stake" },
    ]);
    const game = runningGameOf(accepted.state, "a")!;
    expect(game.players).toEqual(["a", "b"]);
    expect(game.match.phase === "in_round" && game.match.hearts).toEqual({
      p1: 4,
      p2: 4,
    });
    expect(accepted.state.challenges).toEqual([]);
  });

  it("checks the stake, hearts and target", () => {
    const s = seated(LOBBY, ["a", "b"]);
    expect(refused(s, challenge("a", 1, 450))).toContain("500 to 1500");
    expect(refused(s, challenge("a", 1, 1600))).toContain("500 to 1500");
    expect(refused(s, challenge("a", 1, 600, 6))).toContain("3 to 5 hearts");
    expect(refused(s, challenge("a", 0))).toBe("you can't challenge yourself");
    expect(refused(s, challenge("a", 5))).toBe("nobody is sitting there");
    const out = act(s, challenge("a", 1)).state;
    expect(refused(out, challenge("a", 1))).toBe(
      "you already have a challenge out"
    );
  });

  it("gives the stake back on a decline, a cancel or a lapse", () => {
    const s = act(seated(LOBBY, ["a", "b"]), challenge("a", 1), 1_000).state;
    const back = [
      { type: "chipsPaid", playerId: "a", amount: 600, reason: "refund" },
    ];
    expect(act(s, { type: "decline", playerId: "b", seat: 0 }).events).toEqual(
      back
    );
    expect(act(s, { type: "cancel", playerId: "a" }).events).toEqual(back);
    expect(tickState(s, rng, 1_000 + CHALLENGE_TTL_MS - 1)).toBeNull();
    const lapsed = tickState(s, rng, 1_000 + CHALLENGE_TTL_MS)!;
    expect(lapsed.events).toEqual(back);
    expect(lapsed.state.challenges).toEqual([]);
    expect(
      refused(lapsed.state, { type: "accept", playerId: "b", seat: 0 })
    ).toBe("that challenge is gone");
  });

  it("drops the other challenges of two players who start a match", () => {
    let s = seated(LOBBY, ["a", "b", "c"]);
    s = act(s, challenge("a", 1, 800)).state;
    s = act(s, challenge("c", 1, 500)).state;
    const accepted = act(s, { type: "accept", playerId: "b", seat: 0 });
    expect(accepted.events).toEqual([
      { type: "chipsCommitted", playerId: "b", amount: 800, reason: "stake" },
      { type: "chipsPaid", playerId: "c", amount: 500, reason: "refund" },
    ]);
    expect(refused(accepted.state, challenge("c", 1))).toBe(
      "they are playing a match"
    );
  });

  it("gives back the challenges a leaving player was in", () => {
    let s = seated(LOBBY, ["a", "b"]);
    s = act(s, challenge("a", 1, 900)).state;
    expect(act(s, { type: "leave", playerId: "b" }).events).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 900, reason: "refund" },
    ]);
  });
});

describe("challenges at the quick-match table", () => {
  const challenge = (from: string, seat: number, amount = 500) =>
    ({ type: "challenge", playerId: from, seat, amount, hearts: 3 }) as const;

  it("lets a player challenge one who is waiting in the queue", () => {
    let s = seated(QUICK, ["a", "b"]);
    s = act(s, { type: "queue", playerId: "b", amount: 1000 }).state;
    s = act(s, challenge("a", 1)).state;
    const accepted = act(s, { type: "accept", playerId: "b", seat: 0 });
    expect(accepted.events).toEqual([
      { type: "chipsPaid", playerId: "b", amount: 1000, reason: "refund" },
      { type: "chipsCommitted", playerId: "b", amount: 500, reason: "stake" },
    ]);
    expect(accepted.state.queue).toEqual([]);
    expect(runningGameOf(accepted.state, "a")!.stakes).toEqual([500, 500]);
  });

  it("refuses a challenge from a player waiting in the queue", () => {
    let s = seated(QUICK, ["a", "b"]);
    s = act(s, { type: "queue", playerId: "a", amount: 500 }).state;
    expect(refused(s, challenge("a", 1))).toBe(
      "you are already waiting for a match"
    );
  });

  it("drops the challenges made to two players the queue pairs", () => {
    let s = seated(QUICK, ["a", "b", "c"]);
    s = act(s, { type: "queue", playerId: "b", amount: 500 }).state;
    s = act(s, challenge("c", 1, 600)).state;
    const paired = act(s, { type: "queue", playerId: "a", amount: 500 });
    expect(paired.events).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 500, reason: "stake" },
      { type: "chipsPaid", playerId: "c", amount: 600, reason: "refund" },
    ]);
    expect(paired.state.challenges).toEqual([]);
  });

  it("has none at the AI's tables", () => {
    expect(refused(seated(AI, ["a"]), challenge("a", 0))).toBe(
      "the AI's tables have no challenges"
    );
  });
});

describe("vs AI", () => {
  const sat = () => seated(AI, ["me"]);
  const OPEN = MATCH_INTRO_MS;

  it("takes no chips to sit, and the chosen wager to play", () => {
    expect(
      refused(sat(), { type: "play", playerId: "me", amount: 550 })
    ).toContain("500 to 1500");
    const played = act(sat(), { type: "play", playerId: "me", amount: 600 });
    expect(played.events).toEqual([
      { type: "chipsCommitted", playerId: "me", amount: 600, reason: "stake" },
    ]);
    expect(runningGameOf(played.state, "me")?.players).toEqual(["me", null]);
  });

  it("has the AI pick a moment into each round, and never time out", () => {
    const s = act(sat(), { type: "play", playerId: "me", amount: 500 }).state;
    expect(tickState(s, rng, OPEN + AI_THINK_MS - 1)).toBeNull();
    const due = tickState(s, sequenceRng([2]), OPEN + AI_THINK_MS)!;
    const m = runningGameOf(due.state, "me")!.match;
    expect(m.phase === "in_round" && m.round.picks).toEqual({
      p1: null,
      p2: "scissors",
    });
  });

  it("pays twice the wager on a win and nothing on a loss", () => {
    const run = (ai: number) => {
      let s = act(sat(), { type: "play", playerId: "me", amount: 700 }).state;
      let events: ChipEvent[] = [];
      for (let guard = 0; guard < 10; guard++) {
        const m = runningGameOf(s, "me")?.match;
        if (!m || m.phase !== "in_round") break;
        s = act(s, pick("me", "rock"), m.round.opensAt).state;
        s = tickState(
          s,
          sequenceRng([ai]),
          m.round.opensAt + AI_THINK_MS
        )!.state;
        ({ state: s, events } = reveal(s, "me"));
      }
      return { s, events };
    };
    const won = run(2);
    expect(won.events).toEqual([
      { type: "chipsPaid", playerId: "me", amount: 1400, reason: "win" },
    ]);
    const lost = run(1);
    expect(lost.events).toEqual([]);
    expect(lastGameOf(lost.s, "me")).toMatchObject({ winner: 1 });
  });

  it("keeps only the player's latest result", () => {
    let s = act(sat(), { type: "play", playerId: "me", amount: 500 }).state;
    for (let guard = 0; guard < 20; guard++) {
      const m = runningGameOf(s, "me")?.match;
      if (!m || m.phase !== "in_round") break;
      s = tickState(s, rng, m.round.resolveAt)!.state;
    }
    expect(lastGameOf(s, "me")?.match.phase).toBe("ended");
    s = act(s, { type: "play", playerId: "me", amount: 500 }).state;
    expect(s.games).toHaveLength(1);
  });
});
