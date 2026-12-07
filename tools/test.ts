// npm test: Vitest for packages, games and apps, then Jest for services/game.
// Both run even if the first fails; the exit code is non-zero if either does.
import { bin, runNode, say } from "./lib/run.ts";

say("> vitest run");
const vitest = runNode(bin("vitest", "vitest.mjs"), ["run"]);
say("> jest (services/game)");
const jest = runNode(bin("jest", "bin/jest.js"), [
  "--config",
  "services/game/jest.config.mjs",
]);
process.exit(vitest === 0 && jest === 0 ? 0 : 1);
