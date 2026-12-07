// The game API as a Fastify app, apart from Next and the HTTP server so tests
// can drive it with inject(). Its routes are written from the API's root
// (/session, /tables/:id); main.ts mounts it at /api.
import Fastify, {
  type FastifyInstance,
  type FastifyServerFactory,
} from "fastify";
import type { Rng } from "@casino/sdk";
import type { GameEntry } from "@game-demos/shared/game";
import { buildContainer } from "./di/container";
import type { Ledger } from "./modules/ledger/ledger";
import { healthRoutes } from "./routes/health";
import { sessionRoutes } from "./routes/session";
import { tableRoutes } from "./routes/tables";

export interface AppOptions {
  /** The enabled games: their fixed tables open at start-up. */
  games: readonly GameEntry[];
  ledger: Ledger;
  rng: Rng;
  /** Clock, injectable for tests. */
  now?: () => number;
  /** How often every table's clock runs with nobody asking (ms); 0: never. */
  tickMs?: number;
  logLevel?: string;
  serverFactory?: FastifyServerFactory;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logLevel ? { level: opts.logLevel } : false,
    bodyLimit: 4096,
    serverFactory: opts.serverFactory,
  });
  const container = buildContainer({
    games: opts.games,
    ledger: opts.ledger,
    rng: opts.rng,
    clock: opts.now ?? Date.now,
    logger: { info: (m) => app.log.info(m), error: (e) => app.log.error(e) },
  });
  const { sessionService, tableService } = container.cradle;

  app.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    const status = err.statusCode ?? 500;
    if (status >= 500) app.log.error(err);
    void reply
      .status(status)
      .send({ error: status >= 500 ? "internal error" : err.message });
  });
  app.setNotFoundHandler((_req, reply) => {
    void reply.status(404).send({ error: "not found" });
  });

  await app.register(healthRoutes);
  await app.register(sessionRoutes(sessionService));
  await app.register(tableRoutes(tableService, sessionService));

  if (opts.tickMs) {
    const timer = setInterval(() => void tableService.sweep(), opts.tickMs);
    app.addHook("onClose", async () => clearInterval(timer));
  }
  return app;
}
