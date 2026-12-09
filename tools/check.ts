// npm run check: every check before a commit, in order: format, lint, types,
// tests, the seams, the games' documents, the guardrails, the settings and the
// production build. The pre-commit hook runs it, so this is the one list. The
// SDK comparison (npm run sdk:diff) is not in it: it reads VCW's checkout,
// which moves on its own, so it runs only when asked. All run; the exit code says if any failed. First, though,
// env:check: with Node too old or the packages out of step with the lockfile
// the rest would fail for that reason, slowly, so check stops there.
import { bin, runNode, say } from "./lib/run.ts";

say("=== env:check");
if (runNode("tools/env-check.ts", []) !== 0) {
  say("\ncheck failed: env:check (fix the setup first)");
  process.exit(1);
}

// npm says where its own CLI is; the build runs through it (npm run build),
// never through a shell.
const npm = process.env.npm_execpath;
if (!npm) {
  say("check: run it as npm run check");
  process.exit(2);
}

const steps: readonly [string, string, readonly string[]][] = [
  ["format:check", bin("prettier", "bin/prettier.cjs"), ["--check", "."]],
  ["lint", bin("eslint", "bin/eslint.js"), ["."]],
  ["typecheck", "tools/typecheck.ts", []],
  ["test", "tools/test.ts", []],
  ["seams:check", bin("tsx", "dist/cli.mjs"), ["tools/check-seams.ts"]],
  ["docs:check", bin("tsx", "dist/cli.mjs"), ["tools/game-docs.ts"]],
  ["guards:check", "tools/guards-check.ts", []],
  ["validate:env", bin("tsx", "dist/cli.mjs"), ["tools/validate-env.ts"]],
  ["build", npm, ["run", "build"]],
];

const failed: string[] = [];
for (const [name, script, args] of steps) {
  say(`\n=== ${name}`);
  if (runNode(script, args) !== 0) failed.push(name);
}
say(
  failed.length === 0
    ? "\ncheck: all passed"
    : `\ncheck failed: ${failed.join(", ")}`
);
process.exit(failed.length === 0 ? 0 : 1);
