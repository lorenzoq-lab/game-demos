// The fixed tables of the enabled games, run by their plugins' GameDefs: reads
// catch each table's clock up, actions are queued per table, chips move only
// through the ledger. Adapted from VCW's services/game/src/app.ts, without the
// world's house players.
import type {
  ActionRequest,
  ChipEvent,
  GameDef,
  Rng,
  TableResponse,
  TableSummary,
} from "@casino/sdk";
import type { GameEntry } from "@game-demos/shared/game";
import {
  ConflictError,
  InsufficientChipsError,
  NotFoundError,
} from "../../shared/errors";
import type { Ledger } from "../ledger/ledger";
import type { Player, SessionService } from "../sessions/sessions.service";

/**
 * A seated player not heard from for this long (ms) has gone: the sweep stands
 * them up once their table lets them. Pages poll about once a second; hidden
 * tabs may be held to once a minute, so this leaves room. (VCW's figure.)
 */
export const ABSENT_MS = 120_000;

/**
 * A player who sits at one table while their seat at another hasn't been
 * polled for this long (ms) has moved on: they are stood up there first, if
 * that table lets them leave. Long enough for a page that is still open (it
 * polls about once a second), short enough that switching games just works.
 */
export const AWAY_MS = 10_000;

interface Table {
  id: string;
  game: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each table's own game types
  def: GameDef<any, any>;
  state: unknown;
  version: number;
  /** Tail of this table's queue: its actions never interleave. */
  queue: Promise<unknown>;
  /** When each player last read or acted at this table (ms). */
  seen: Map<string, number>;
}

export interface Logger {
  info(message: string): void;
  error(error: unknown): void;
}

export class TableService {
  private readonly tables = new Map<string, Table>();

  constructor(
    games: readonly GameEntry[],
    private readonly ledger: Ledger,
    private readonly rng: Rng,
    private readonly clock: () => number,
    private readonly sessionService: SessionService,
    private readonly logger: Logger
  ) {
    for (const { plugin, meta } of games) {
      for (const { id } of meta.tables) {
        this.tables.set(id, {
          id,
          game: plugin.id,
          def: plugin.def,
          state: plugin.def.create(id),
          version: 0,
          queue: Promise.resolve(),
          seen: new Map(),
        });
      }
    }
  }

  list(): TableSummary[] {
    return [...this.tables.values()].map((t) => ({
      id: t.id,
      game: t.game,
      ...t.def.summary(t.state),
    }));
  }

  async read(id: string, viewer: Player | null): Promise<TableResponse> {
    const table = this.require(id);
    if (viewer) table.seen.set(viewer.id, this.clock());
    return this.serialised(table, async () => {
      await this.catchUp(table);
      return this.response(table, viewer);
    });
  }

  async act(
    id: string,
    player: Player,
    body: ActionRequest
  ): Promise<TableResponse> {
    const table = this.require(id);
    const action = table.def.parse(body, player.id);
    table.seen.set(player.id, this.clock());
    if (body.type === "sit") await this.leaveIfAway(table, player.id);
    return this.serialised(table, async () => {
      await this.catchUp(table);
      // One seat per player across every table; checked and committed with no
      // await between, so two sits at different tables can't both pass.
      if (body.type === "sit") {
        const elsewhere = this.seatedElsewhere(table, player.id);
        if (elsewhere)
          throw new ConflictError(`you are already seated at ${elsewhere}`);
      }
      const result = table.def.apply(
        table.state,
        action,
        this.rng,
        this.clock()
      );
      if (!result.ok) throw new ConflictError(result.error);
      // Take the chips before the new state counts: if the player can't cover
      // them, the result is dropped (an action commits chips at most once).
      const ref = table.def.ref(result.state);
      for (const e of result.events) {
        if (e.type !== "chipsCommitted") continue;
        try {
          await this.ledger.debit(e.playerId, e.amount, e.reason, ref);
        } catch (err) {
          if (err instanceof InsufficientChipsError)
            throw new ConflictError("not enough chips");
          throw err;
        }
      }
      await this.commit(table, result.state, result.events);
      return this.response(table, player);
    });
  }

  /** Every table's clock, and absent players stood up: run on a timer. */
  sweep(): Promise<void>[] {
    return [...this.tables.values()].map((table) =>
      this.serialised(table, async () => {
        await this.catchUp(table);
        await this.standUpAbsent(table);
      }).catch((err: unknown) => this.logger.error(err))
    );
  }

  private require(id: string): Table {
    const table = this.tables.get(id);
    if (!table) throw new NotFoundError("no such table");
    return table;
  }

  /**
   * Before a sit: stands the player up at any other table whose page they
   * have left (not polled for AWAY_MS). Each table in its own queue, never one
   * inside another's, so two tables can't wait on each other.
   */
  private async leaveIfAway(table: Table, playerId: string): Promise<void> {
    const now = this.clock();
    for (const other of this.tables.values()) {
      if (other === table) continue;
      if (now - this.seenAt(other, playerId) < AWAY_MS) continue;
      await this.serialised(other, async () => {
        await this.catchUp(other);
        await this.standUp(other, playerId, `moved to ${table.id}`);
      });
    }
  }

  /** When the player last read or acted at this table, else their last request anywhere. */
  private seenAt(table: Table, playerId: string): number {
    return table.seen.get(playerId) ?? this.sessionService.lastSeenAt(playerId);
  }

  private seatedElsewhere(table: Table, playerId: string): string | null {
    for (const other of this.tables.values()) {
      if (other !== table && other.def.seatOf(other.state, playerId) !== -1)
        return other.id;
    }
    return null;
  }

  private async response(
    table: Table,
    viewer: Player | null
  ): Promise<TableResponse> {
    const names: Record<string, string> = {};
    for (const id of table.def.players(table.state) as string[]) {
      names[id] = this.sessionService.nameOf(id);
    }
    const now = this.clock();
    return {
      table: table.def.view(table.state, viewer?.id ?? null, now),
      names,
      balance: viewer ? await this.ledger.balance(viewer.id) : null,
      version: table.version,
      turnDeadline: table.def.deadline(table.state),
      serverTime: now,
    };
  }

  /** Swaps in the new state and pays what it owes. Inside `serialised`. */
  private async commit(
    table: Table,
    next: unknown,
    events: ChipEvent[]
  ): Promise<void> {
    table.state = next;
    table.version += 1;
    const ref = table.def.ref(next);
    for (const e of events) {
      if (e.type === "chipsPaid")
        await this.ledger.credit(e.playerId, e.amount, e.reason, ref);
    }
  }

  /** Runs the table's clock up to now. Inside `serialised`. */
  private async catchUp(table: Table): Promise<void> {
    for (let guard = 0; guard < 1000; guard++) {
      const step = table.def.tick(table.state, this.rng, this.clock());
      if (!step) return;
      if (step.events.some((e: ChipEvent) => e.type === "chipsCommitted")) {
        throw new Error(`table ${table.id}: a timed step tried to take chips`);
      }
      await this.commit(table, step.state, step.events);
    }
    this.logger.error(new Error(`table ${table.id}: its clock did not settle`));
  }

  /** Stands up the players this table hasn't heard from for ABSENT_MS. Inside `serialised`. */
  private async standUpAbsent(table: Table): Promise<void> {
    const now = this.clock();
    for (const id of table.def.players(table.state) as string[]) {
      if (now - this.seenAt(table, id) < ABSENT_MS) continue;
      await this.standUp(table, id, "not heard from");
    }
  }

  /**
   * Has the player leave this table, if they are seated and the game lets
   * them go without taking chips (a feature still running keeps them).
   * Inside `serialised`.
   */
  private async standUp(table: Table, id: string, why: string): Promise<void> {
    if (table.def.seatOf(table.state, id) === -1) return;
    const leave = table.def.parse({ type: "leave" }, id);
    const result = table.def.apply(table.state, leave, this.rng, this.clock());
    if (
      !result.ok ||
      result.events.some((e: ChipEvent) => e.type === "chipsCommitted")
    )
      return;
    await this.commit(table, result.state, result.events);
    table.seen.delete(id);
    this.logger.info(
      `table ${table.id}: ${this.sessionService.nameOf(id)} left (${why})`
    );
  }

  /** Runs `work` after everything already queued for this table. */
  private serialised<T>(table: Table, work: () => Promise<T>): Promise<T> {
    const run = table.queue.then(work, work);
    table.queue = run.catch(() => undefined);
    return run;
  }
}
