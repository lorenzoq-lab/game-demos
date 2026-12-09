// npm run env:check: whether this checkout is set up as the dev-setup skill
// leaves it: Node new enough, node_modules installed from package-lock.json,
// the git hooks on, and (a warning only) tech-core beside it. Fast (no
// network, no npm) so it runs before npm run dev, first in npm run check,
// after a pull or checkout (git hooks) and when a Claude Code session starts.
// Prints one line per finding with its fix; --quiet prints nothing when all
// is well. Fails on a problem, never on a warning. Built-in modules only.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hooksFinding,
  installFinding,
  nodeFinding,
  techCoreFinding,
  type Finding,
} from "./lib/env-check.ts";
import { root, say } from "./lib/run.ts";

const quiet = process.argv.includes("--quiet");

const readJson = (path: string): unknown =>
  existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
const packagesOf = (json: unknown) =>
  (json as { packages?: Record<string, object> } | null)?.packages ?? null;

const pkg = readJson(join(root, "package.json")) as {
  engines?: { node?: string };
} | null;
const git = spawnSync("git", ["config", "--get", "core.hooksPath"], {
  cwd: root,
  encoding: "utf8",
});

const findings = [
  nodeFinding(process.version, pkg?.engines?.node),
  installFinding(
    packagesOf(readJson(join(root, "package-lock.json"))) ?? {},
    packagesOf(readJson(join(root, "node_modules", ".package-lock.json")))
  ),
  hooksFinding(git.status === 0 ? git.stdout : null),
  techCoreFinding(existsSync(join(root, "..", "tech-core", "guardrails.md"))),
].filter((f): f is Finding => f !== null);

for (const f of findings) say(`env:check: ${f.level}: ${f.message}`);
const problems = findings.filter((f) => f.level === "problem").length;
if (findings.length === 0 && !quiet) say("env:check: ok");
process.exit(problems > 0 ? 1 : 0);
