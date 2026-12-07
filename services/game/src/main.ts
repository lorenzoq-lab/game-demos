// game-demos' service: one Node process on one port (tech-core's
// single-process shape).
//
//   /api/*                  the game API (app.ts): health, sessions, tables
//   /<slug>/api/*, /_/*     reserved per game: answered by the API (404 for now)
//   /media/<slug>/<v>/<key> built assets from dist/media (when the media URL is /media)
//   /<slug>/ws              reserved: upgrades are refused
//   everything else         the web app (apps/web, Next.js): the hub and games
//
// It checks the catalog (slugs, tables, skins, route files) before listening
// and refuses to start on any problem. Everything is in memory and starts
// afresh with the process.
import { createHash, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import next from "next";
import { API_PATH } from "@casino/sdk";
import { games as catalog } from "@game-demos/catalog";
import { catalogProblems, pinProblem } from "@game-demos/shared/game";
import { RESERVED_GAME_PATHS } from "@game-demos/shared/paths";
import { routeProblems } from "@game-demos/shared/routes";
import { deploymentSkins, enabledGames } from "@game-demos/shared/settings";
import { siteLight } from "@game-demos/shared/site";
import { buildApp } from "./app";
import { readEnv } from "./config/env";
import { InMemoryLedger } from "./modules/ledger/ledger";
import { MEDIA_PATH, MediaServer } from "./modules/media/media";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const webDir = fileURLToPath(new URL("../../../apps/web", import.meta.url));
// --prod serves the web app's production build (`npm run build` first).
const dev =
  !process.argv.includes("--prod") && process.env.NODE_ENV !== "production";
if (!dev) Object.assign(process.env, { NODE_ENV: "production" });

// The repository's .env files, as the web app's next.config.mjs loads them.
nextEnv.loadEnvConfig(root, dev);
const env = readEnv();

function refuse(problems: readonly string[]): never {
  process.stderr.write(
    `\nThe service can't start:\n${problems.map((p) => `  ${p}`).join("\n")}\n\n`
  );
  process.exit(1);
}

let games;
try {
  games = enabledGames(catalog, env.GAMES_ENABLED);
  deploymentSkins(catalog, env.GAME_SKINS);
} catch (err) {
  refuse([(err as Error).message]);
}
const slugs = games.map((g) => g.meta.slug);
const sha256 = (text: string): string =>
  createHash("sha256").update(text).digest("hex");
const problems = [
  ...catalogProblems(catalog, siteLight),
  ...catalog.flatMap((g) => {
    const issue = g.assets ? pinProblem(g.assets, sha256) : null;
    return issue ? [`${g.meta.slug}: ${issue}`] : [];
  }),
  ...routeProblems(`${webDir}/src/app`, slugs),
];
if (problems.length > 0) refuse(problems);

const isUnder = (url: string, path: string): boolean =>
  url === path || url.startsWith(`${path}/`) || url.startsWith(`${path}?`);

/** The reserved part of a game's path this URL is in, if any. */
const reservedGamePath = (url: string): string | null => {
  const [, slug, part] = url.split("?")[0]!.split("/");
  if (!slug || !part || !slugs.includes(slug)) return null;
  return RESERVED_GAME_PATHS.includes(part) || part.startsWith("_")
    ? part
    : null;
};

// Built assets, when the browser is told to read them here.
const media =
  env.NEXT_PUBLIC_MEDIA_URL === MEDIA_PATH
    ? new MediaServer(`${root}dist/media`)
    : null;

const web = next({ dev, dir: webDir, hostname: env.HOST, port: env.PORT });
await web.prepare();
const handleWeb = web.getRequestHandler();

const app = await buildApp({
  games,
  // Dice and cards use the operating system's cryptographic RNG.
  rng: { int: (maxExclusive) => randomInt(maxExclusive) },
  ledger: new InMemoryLedger(),
  tickMs: 500,
  logLevel: env.LOG_LEVEL,
  serverFactory: (handleApi) => {
    const server = createServer((req, res) => {
      const url = req.url ?? "/";
      if (isUnder(url, API_PATH)) {
        const rest = url.slice(API_PATH.length);
        req.url =
          rest.startsWith("/") || rest.startsWith("?") ? rest : `/${rest}`;
        if (req.url.startsWith("?")) req.url = `/${req.url}`;
        handleApi(req, res);
      } else if (media && isUnder(url, MEDIA_PATH)) {
        media.serve(url.slice(MEDIA_PATH.length), req, res);
      } else if (reservedGamePath(url)) {
        handleApi(req, res);
      } else {
        void handleWeb(req, res);
      }
    });
    // Next adds its own upgrade listener (hot reloading at /_next/*) and leaves
    // other paths alone; a game's reserved ws path is refused here until it is
    // used.
    server.on("upgrade", (req, socket) => {
      if (reservedGamePath(req.url ?? "/") === "ws") socket.destroy();
    });
    return server;
  },
});

await app.listen({ port: env.PORT, host: env.HOST });
app.log.info(
  `game-demos on http://${env.HOST}:${env.PORT} (${dev ? "dev" : "production"}), games: ${slugs.join(", ")}`
);

const stop = (): void => {
  void app.close().then(() => process.exit(0));
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
