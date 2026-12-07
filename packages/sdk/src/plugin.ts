/**
 * The contract between the game service and a table game: the game's server part (`GameDef`), its optional house
 * players, and the registry the service finds games in by id. The service names no game; a world lists the plugins it
 * runs.
 */
import type { ActionRequest, TableSummary, TableViewBase } from "./api";
import type { ChipEvent, EngineResult } from "./chips";
import type { Rng } from "./rng";

/** An error the game API answers with its status code (400 for a malformed action, 409 for a refused one, ...). */
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string
  ) {
    super(message);
  }
}

/**
 * One game as the server runs it. Engines are pure; the server keeps each table's state, passes the clock in, and
 * moves chips through the ledger from their events. `apply` may commit chips (at most one debit per action); `tick`
 * never does.
 */
export interface GameDef<S, A, V extends TableViewBase = TableViewBase> {
  create(id: string): S;
  /** Turns a request body into the engine's action, or throws a 400. */
  parse(body: ActionRequest, playerId: string): A;
  apply(state: S, action: A, rng: Rng, now: number): EngineResult<S>;
  /** One timed step due at `now`, or null when nothing is due. */
  tick(
    state: S,
    rng: Rng,
    now: number
  ): { state: S; events: ChipEvent[] } | null;
  view(state: S, viewerId: string | null, now: number): V;
  seatOf(state: S, playerId: string): number;
  players(state: S): string[];
  /** When the player to act loses their turn, or null. */
  deadline(state: S): number | null;
  /** Ledger reference for chips moved in this state: "<table>#<round>". */
  ref(state: S): string;
  summary(state: S): Omit<TableSummary, "id" | "game">;
}

/** A required number in a request body, or a 400 naming it. */
export function requireNumber(v: unknown, what: string): number {
  if (typeof v !== "number") throw new HttpError(400, `${what} is required`);
  return v;
}

/** The request's action type if it is one of `types`, or a 400. */
export function actionType<T extends string>(
  types: readonly T[],
  body: ActionRequest
): T {
  if (
    typeof body.type !== "string" ||
    !(types as readonly string[]).includes(body.type)
  )
    throw new HttpError(400, "unknown action type");
  return body.type as T;
}

/** A table gesture a seated figure makes: chips pushed forward, a tap on the felt, a wave-off. */
export type TableGesture = "bet" | "tap" | "wave";

/**
 * House players, for a game a player can't play alone. The game service does the bookkeeping: each table of the game
 * gets one, seated on standby from the start and named with the AI tag; it sits in when a first real player is alone
 * at the table, plays its turns after a moment's thought, and stands up when `leaves` says so. The game decides the
 * rest, here. Every view passed in is the house player's own (it sees only what a player in its seat would), except
 * for `seat` and `buyIn`, which see the table as a spectator does.
 */
export interface HousePlayers<V extends TableViewBase = TableViewBase> {
  /** Who sits in for the house: a name and a player character. The game's tables take them in turn. */
  readonly players: readonly { name: string; avatar: number }[];
  /** The seat a house player waits at, on standby. */
  readonly standbySeat: number;
  /**
   * Where its figure sits at `seat`, in the table's own coordinates (its middle at the origin, the players' side
   * towards +z), as `toWorld` takes them. The game service puts the figure there in the room, with the table's
   * placement.
   */
  seatAt(seat: number): { x: number; z: number };
  /** What it says as it sits in, given its name without the AI tag. */
  greeting(name: string): string[];
  /** When each line of the greeting comes, after it sat in (ms). */
  readonly greetingAtMs: readonly number[];
  /** How long it takes over a decision (ms): at least thinkMs, plus up to thinkSpreadMs. */
  readonly thinkMs: number;
  readonly thinkSpreadMs: number;
  /** The seat to take beside a lone player at `humanSeat`, preferring `preferred`, or undefined when none will do. */
  seat(view: V, preferred: number, humanSeat: number): number | undefined;
  /** The chips it sits in with (`amount` of its sit action); the house tops its balance up when it is short. */
  buyIn(view: V): number;
  /** Whether it stands up now; `humans` is how many real players are seated at the table. */
  leaves(view: V, humans: number): boolean;
  /** Its move, or null when it has nothing to decide. `roll` is a number in [0, 1) that varies the play. */
  move(view: V, roll: number): ActionRequest | null;
  /** The gesture its figure makes as it plays `move`. */
  gesture(move: ActionRequest): TableGesture;
}

/** A table game: its id on the API and the floor, its server part, and its house players if it has any. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TablePlugin<S = any, A = any, V extends TableViewBase = any> {
  id: string;
  kind: "table";
  def: GameDef<S, A, V>;
  house?: HousePlayers<V>;
}

/** The games a deployment runs, by id. */
export type GameRegistry = Readonly<Record<string, TablePlugin>>;

/** A registry of these plugins; two plugins with one id are refused. */
export function gameRegistry(plugins: readonly TablePlugin[]): GameRegistry {
  const byId: Record<string, TablePlugin> = {};
  for (const p of plugins) {
    if (Object.hasOwn(byId, p.id))
      throw new Error(`two game plugins have the id ${p.id}`);
    byId[p.id] = p;
  }
  return Object.freeze(byId);
}
