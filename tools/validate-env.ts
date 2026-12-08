// npm run validate:env (and the web app's prebuild): loads the repository's
// .env files as the service and Next do, then validates both settings schemas
// and checks GAMES_ENABLED and GAME_SKINS against the catalog, for this run's
// NODE_ENV (production leaves dev-only games out). Prints which
// variables are set, never their values. Run with tsx (it imports workspace
// TypeScript).
import nextEnv from "@next/env";
import { games } from "@game-demos/catalog";
import { deploymentSkins, enabledGames } from "@game-demos/shared/settings";
import { readEnv } from "../services/game/src/config/env";
import { root, say } from "./lib/run.ts";

nextEnv.loadEnvConfig(root, process.env.NODE_ENV !== "production");

try {
  const service = readEnv();
  // The web app's schema reads process.env when it is imported.
  await import("../apps/web/src/env");
  const enabled = enabledGames(games, service.GAMES_ENABLED, {
    production: process.env.NODE_ENV === "production",
  });
  deploymentSkins(games, service.GAME_SKINS);
  const names = [
    "PORT",
    "HOST",
    "GAMES_ENABLED",
    "GAME_SKINS",
    "NEXT_PUBLIC_MEDIA_URL",
    "LOG_LEVEL",
  ];
  say(`validate:env: ok (${enabled.length} of ${games.length} games enabled)`);
  say(
    `  set: ${names.filter((n) => process.env[n]).join(", ") || "none (defaults)"}`
  );
} catch (err) {
  say(
    `validate:env failed:\n${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
}
