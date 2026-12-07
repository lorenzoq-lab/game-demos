// The service's Awilix container (tech-core: CLASSIC injection, singletons).
// Constructor parameter names match the keys registered here.
import {
  asClass,
  asValue,
  createContainer,
  InjectionMode,
  type AwilixContainer,
} from "awilix";
import type { Rng } from "@casino/sdk";
import type { GameEntry } from "@game-demos/shared/game";
import type { Ledger } from "../modules/ledger/ledger";
import { SessionService } from "../modules/sessions/sessions.service";
import { TableService, type Logger } from "../modules/tables/tables.service";

export interface Cradle {
  games: readonly GameEntry[];
  ledger: Ledger;
  rng: Rng;
  clock: () => number;
  logger: Logger;
  sessionService: SessionService;
  tableService: TableService;
}

export function buildContainer(deps: {
  games: readonly GameEntry[];
  ledger: Ledger;
  rng: Rng;
  clock: () => number;
  logger: Logger;
}): AwilixContainer<Cradle> {
  const container = createContainer<Cradle>({
    injectionMode: InjectionMode.CLASSIC,
    strict: true,
  });
  container.register({
    games: asValue(deps.games),
    ledger: asValue(deps.ledger),
    rng: asValue(deps.rng),
    clock: asValue(deps.clock),
    logger: asValue(deps.logger),
    sessionService: asClass(SessionService).singleton(),
    tableService: asClass(TableService).singleton(),
  });
  return container;
}
