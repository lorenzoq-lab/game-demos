// npm run check: every check before a commit, in order: format, lint, types,
// tests, the seams, the games' documents, the guardrails, the settings and the
// SDK comparison. All run; the exit code says if any failed.
import { bin, runNode, say } from "./lib/run.ts";

const steps: readonly [string, string, readonly string[]][] = [
  ["format:check", bin("prettier", "bin/prettier.cjs"), ["--check", "."]],
  ["lint", bin("eslint", "bin/eslint.js"), ["."]],
  ["typecheck", "tools/typecheck.ts", []],
  ["test", "tools/test.ts", []],
  ["seams:check", bin("tsx", "dist/cli.mjs"), ["tools/check-seams.ts"]],
  ["docs:check", bin("tsx", "dist/cli.mjs"), ["tools/game-docs.ts"]],
  ["guards:check", "tools/guards-check.ts", []],
  ["validate:env", bin("tsx", "dist/cli.mjs"), ["tools/validate-env.ts"]],
  ["sdk:diff", "tools/sdk-diff.ts", []],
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
