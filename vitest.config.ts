// Vitest for everything outside services/ (packages, games, apps), as in VCW.
// services/ is tested with Jest (services/game/jest.config.mjs).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.{ts,tsx}",
      "catalog/**/*.test.{ts,tsx}",
      "tools/**/*.test.ts",
      "games/*/**/*.test.{ts,tsx}",
      "apps/*/src/**/*.test.{ts,tsx}",
    ],
    exclude: ["**/node_modules/**", "services/**"],
    // Node 25 and later have their own localStorage (empty without
    // --localstorage-file), which hides jsdom's in the tests: turned off.
    execArgv: ["--no-experimental-webstorage"],
  },
});
