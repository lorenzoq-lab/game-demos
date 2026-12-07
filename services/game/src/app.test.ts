// The game API through inject(): health, sessions, tables, actions and chips,
// with a made-up one-seat game so no real game or Next is loaded.
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { FastifyInstance } from "fastify";
import {
  actionType,
  wholeChips,
  type GameDef,
  type SessionResponse,
  type TableResponse,
  type TableSummary,
  type TableViewBase,
} from "@casino/sdk";
import type { GameEntry } from "@game-demos/shared/game";
import { buildApp } from "./app";
import { buildContainer } from "./di/container";
import { InMemoryLedger } from "./modules/ledger/ledger";
import { STARTING_CHIPS } from "./modules/sessions/sessions.service";
import { ABSENT_MS, AWAY_MS } from "./modules/tables/tables.service";

interface S {
  id: string;
  seat: string | null;
  bet: number;
  dueAt: number | null;
}
type A =
  | { type: "sit"; playerId: string }
  | { type: "leave"; playerId: string }
  | { type: "bet"; playerId: string; amount: number };

/** One seat; a bet pays double one second later. */
const coinDef: GameDef<
  S,
  A,
  TableViewBase & { seat: string | null; bet: number }
> = {
  create: (id) => ({ id, seat: null, bet: 0, dueAt: null }),
  parse(body, playerId) {
    const type = actionType(["sit", "leave", "bet"] as const, body);
    return type === "bet"
      ? { type, playerId, amount: body.amount ?? 0 }
      : { type, playerId };
  },
  apply(state, action, _rng, now) {
    if (action.type === "sit") {
      if (state.seat) return { ok: false, error: "taken" };
      return {
        ok: true,
        state: { ...state, seat: action.playerId },
        events: [],
      };
    }
    if (action.type === "leave") {
      if (state.seat !== action.playerId || state.bet)
        return { ok: false, error: "can't leave" };
      return { ok: true, state: { ...state, seat: null }, events: [] };
    }
    if (state.seat !== action.playerId || !wholeChips(action.amount))
      return { ok: false, error: "no" };
    return {
      ok: true,
      state: { ...state, bet: action.amount, dueAt: now + 1000 },
      events: [
        {
          type: "chipsCommitted",
          playerId: action.playerId,
          amount: action.amount,
          reason: "bet",
        },
      ],
    };
  },
  tick(state, _rng, now) {
    if (state.dueAt === null || now < state.dueAt || !state.seat) return null;
    return {
      state: { ...state, bet: 0, dueAt: null },
      events: [
        {
          type: "chipsPaid",
          playerId: state.seat,
          amount: state.bet * 2,
          reason: "win",
        },
      ],
    };
  },
  view: (s) => ({ id: s.id, game: "coin", seat: s.seat, bet: s.bet }),
  seatOf: (s, id) => (s.seat === id ? 0 : -1),
  players: (s) => (s.seat ? [s.seat] : []),
  deadline: () => null,
  ref: (s) => `${s.id}#1`,
  summary: (s) => ({
    seats: 1,
    seated: s.seat ? 1 : 0,
    minBet: 1,
    maxBet: 100,
  }),
};

const coin: GameEntry = {
  plugin: { id: "coin", kind: "table", def: coinDef },
  meta: {
    slug: "coin",
    titleKey: "coin.title",
    summaryKey: "coin.summary",
    mode: "single",
    listed: true,
    order: 1,
    tables: [{ id: "coin-1" }, { id: "coin-2" }],
  },
  skins: {
    default: { id: "default", nameKey: "coin.skin" },
    others: [],
    artSlots: [],
    soundSlots: [],
    colorSlots: [],
  },
  dictionary: {},
};

let app: FastifyInstance;
let now = 1_000_000;

beforeEach(async () => {
  now = 1_000_000;
  app = await buildApp({
    games: [coin],
    ledger: new InMemoryLedger(),
    rng: { int: () => 0 },
    now: () => now,
  });
});
afterEach(async () => app.close());

async function signIn(): Promise<SessionResponse> {
  const res = await app.inject({
    method: "POST",
    url: "/session",
    payload: { name: "Ada <b>" },
  });
  expect(res.statusCode).toBe(200);
  return res.json<SessionResponse>();
}

const act = (token: string, table: string, body: object) =>
  app.inject({
    method: "POST",
    url: `/tables/${table}/actions`,
    headers: { authorization: `Bearer ${token}` },
    payload: body,
  });

describe("game API", () => {
  it("answers health checks", async () => {
    expect((await app.inject("/health/status")).json()).toMatchObject({
      status: "ok",
    });
    expect((await app.inject("/health/ready")).json()).toMatchObject({
      ready: true,
    });
  });

  it("starts guest sessions with a clean name and the starting chips", async () => {
    const s = await signIn();
    expect(s).toMatchObject({ name: "Ada b", balance: STARTING_CHIPS });
    const me = await app.inject({
      url: "/me",
      headers: { authorization: `Bearer ${s.token}` },
    });
    expect(me.json()).toMatchObject({
      playerId: s.playerId,
      balance: STARTING_CHIPS,
    });
    expect((await app.inject("/me")).statusCode).toBe(401);
  });

  it("lists the enabled games' fixed tables", async () => {
    const list = (await app.inject("/tables")).json<TableSummary[]>();
    expect(list.map((t) => t.id)).toEqual(["coin-1", "coin-2"]);
    expect((await app.inject("/tables/nope")).statusCode).toBe(404);
  });

  it("takes chips on a bet and pays them through the ledger on the clock", async () => {
    const s = await signIn();
    expect((await act(s.token, "coin-1", { type: "sit" })).statusCode).toBe(
      200
    );
    const bet = await act(s.token, "coin-1", { type: "bet", amount: 100 });
    expect(bet.json<TableResponse>().balance).toBe(STARTING_CHIPS - 100);
    now += 1000;
    const read = await app.inject({
      url: "/tables/coin-1",
      headers: { authorization: `Bearer ${s.token}` },
    });
    expect(read.json<TableResponse>()).toMatchObject({
      balance: STARTING_CHIPS + 100,
      names: { [s.playerId]: "Ada b" },
    });
  });

  it("refuses what the game refuses, malformed bodies, and chips a player lacks", async () => {
    const s = await signIn();
    expect((await act(s.token, "coin-1", { type: "fly" })).statusCode).toBe(
      400
    );
    expect((await act(s.token, "coin-1", { type: 7 })).statusCode).toBe(400);
    expect(
      (await act(s.token, "coin-1", { type: "bet", amount: 5 })).json()
    ).toEqual({ error: "no" });
    await act(s.token, "coin-1", { type: "sit" });
    const broke = await act(s.token, "coin-1", {
      type: "bet",
      amount: STARTING_CHIPS + 1,
    });
    expect(broke.statusCode).toBe(409);
    expect(broke.json()).toEqual({ error: "not enough chips" });
    expect((await act("nobody", "coin-1", { type: "sit" })).statusCode).toBe(
      401
    );
  });

  it("allows one seat per player across tables", async () => {
    const s = await signIn();
    await act(s.token, "coin-1", { type: "sit" });
    const second = await act(s.token, "coin-2", { type: "sit" });
    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({
      error: "you are already seated at coin-1",
    });
  });

  it("moves a player whose first table's page has gone quiet", async () => {
    const s = await signIn();
    const read = (table: string) =>
      app.inject({
        url: `/tables/${table}`,
        headers: { authorization: `Bearer ${s.token}` },
      });
    await act(s.token, "coin-1", { type: "sit" });
    // Watching the second table, not the first: the first page is closed.
    now += AWAY_MS - 1;
    await read("coin-2");
    expect((await act(s.token, "coin-2", { type: "sit" })).statusCode).toBe(
      409
    );
    now += 1;
    expect((await act(s.token, "coin-2", { type: "sit" })).statusCode).toBe(
      200
    );
    const first = (await read("coin-1")).json<TableResponse>();
    expect(first.table).toMatchObject({ seat: null });
  });

  it("answers unknown API paths with a 404", async () => {
    expect((await app.inject("/coin/api/x")).statusCode).toBe(404);
  });
});

describe("absent players", () => {
  it("are stood up by the sweep, and not before ABSENT_MS", async () => {
    const container = buildContainer({
      games: [coin],
      ledger: new InMemoryLedger(),
      rng: { int: () => 0 },
      clock: () => now,
      logger: { info: () => {}, error: () => {} },
    });
    const { sessionService, tableService } = container.cradle;
    const s = await sessionService.start("Ada");
    const player = sessionService.requirePlayer(`Bearer ${s.token}`);
    await tableService.act("coin-1", player, { type: "sit" });
    const seated = () =>
      tableService.list().find((t) => t.id === "coin-1")?.seated;
    now += ABSENT_MS - 1;
    await Promise.all(tableService.sweep());
    expect(seated()).toBe(1);
    now += 1;
    await Promise.all(tableService.sweep());
    expect(seated()).toBe(0);
  });

  it("are counted per table: polling another table doesn't hold a seat", async () => {
    const container = buildContainer({
      games: [coin],
      ledger: new InMemoryLedger(),
      rng: { int: () => 0 },
      clock: () => now,
      logger: { info: () => {}, error: () => {} },
    });
    const { sessionService, tableService } = container.cradle;
    const s = await sessionService.start("Ada");
    const player = sessionService.requirePlayer(`Bearer ${s.token}`);
    await tableService.act("coin-1", player, { type: "sit" });
    for (let t = 0; t < ABSENT_MS; t += 30_000) {
      now += 30_000;
      sessionService.requirePlayer(`Bearer ${s.token}`);
      await tableService.read("coin-2", player);
    }
    await Promise.all(tableService.sweep());
    expect(tableService.list().find((t) => t.id === "coin-1")?.seated).toBe(0);
  });
});
