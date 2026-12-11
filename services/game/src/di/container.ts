// The service's Awilix container (tech-core: CLASSIC injection, singletons).
// Constructor parameter names match the keys registered here. The two services
// are built by factories that read the cradle by key (PROXY), so a minified
// build (the web app's, which runs the API on a Next-only host) still wires
// them: minifying renames constructor parameters.
import {
  asFunction,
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
    sessionService: asFunction(
      (c: Cradle) => new SessionService(c.ledger, c.clock)
    )
      .proxy()
      .singleton(),
    tableService: asFunction(
      (c: Cradle) =>
        new TableService(
          c.games,
          c.ledger,
          c.rng,
          c.clock,
          c.sessionService,
          c.logger
        )
    )
      .proxy()
      .singleton(),
  });
  return container;
}
