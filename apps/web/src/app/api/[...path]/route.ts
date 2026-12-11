// The game API inside the web app, for a host that runs only Next.js (the
// Vercel prototype, docs/ARCHITECTURE.md, "A Vercel prototype"): the service's
// own Fastify app (services/game/src/app.ts), built once per server instance
// and answered in the same process (Fastify's inject), at the paths the
// service gives it (/api/*). As in the service, everything is in memory: it
// lasts as long as the instance, and each table's clock catches up on every
// request. Under the service (npm run dev, npm start) the service answers
// /api/* before Next sees it, so this route is never reached there.
import { randomInt } from "node:crypto";
import type { FastifyInstance, HTTPMethods } from "fastify";
import { games as catalog } from "@game-demos/catalog";
import { enabledGames } from "@game-demos/shared/settings";
import { buildApp } from "@game-demos/server/src/app";
import { InMemoryLedger } from "@game-demos/server/src/modules/ledger/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let service: Promise<FastifyInstance> | null = null;

/** The service's app, built on the first request this instance answers. */
function app(): Promise<FastifyInstance> {
  service ??= buildApp({
    games: enabledGames(catalog, process.env.GAMES_ENABLED ?? "*", {
      production: process.env.NODE_ENV === "production",
    }),
    // Dice and cards use the operating system's cryptographic RNG.
    rng: { int: (maxExclusive) => randomInt(maxExclusive) },
    ledger: new InMemoryLedger(),
    tickMs: 500,
  }).then(async (built) => {
    await built.ready();
    return built;
  });
  return service;
}

/** Statuses a response may not carry a body with. */
const NO_BODY = new Set([204, 205, 304]);
/** Headers the platform sets for the response itself. */
const HOP = new Set(["content-length", "transfer-encoding", "connection"]);

async function handle(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await ctx.params;
  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const res = await (
    await app()
  ).inject({
    method: req.method as HTTPMethods,
    url: `/${path.map(encodeURIComponent).join("/")}${new URL(req.url).search}`,
    headers,
    payload: hasBody ? await req.text() : undefined,
  });
  const out = new Headers();
  for (const [key, value] of Object.entries(res.headers)) {
    if (value === undefined || HOP.has(key)) continue;
    for (const one of Array.isArray(value) ? value : [String(value)])
      out.append(key, one);
  }
  const body =
    req.method === "HEAD" || NO_BODY.has(res.statusCode)
      ? null
      : new Uint8Array(res.rawPayload);
  return new Response(body, { status: res.statusCode, headers: out });
}

export {
  handle as DELETE,
  handle as GET,
  handle as HEAD,
  handle as PATCH,
  handle as POST,
  handle as PUT,
};
