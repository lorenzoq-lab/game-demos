// npm run env:check: whether this checkout is set up as the dev-setup skill
// leaves it: Node new enough, node_modules installed from package-lock.json,
// the git hooks on, and, as warnings only, tech-core beside it and the branch
// against origin/development (AGENTS.md, Git: behind it, on a shared branch).
// Fast (no npm, and no network unless --fetch) so it runs before npm run dev,
// first in npm run check and after a pull or checkout (git hooks); a Claude
// Code session's start runs it with --fetch, so the branch is measured against
// the latest origin/development. Prints one line per finding with its fix;
// --quiet prints nothing when all is well. Fails on a problem, never on a
// warning. Built-in modules only.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hooksFinding,
  installFinding,
  nodeFinding,
  techCoreFinding,
  type Finding,
} from "./lib/env-check.ts";
import { branchWarnings } from "./lib/git-flow.ts";
import { branchState, fetchOrigin, git } from "./lib/git-state.ts";
import { root, say } from "./lib/run.ts";

const quiet = process.argv.includes("--quiet");
const fetched = process.argv.includes("--fetch") ? fetchOrigin() : null;

const readJson = (path: string): unknown =>
  existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
const packagesOf = (json: unknown) =>
  (json as { packages?: Record<string, object> } | null)?.packages ?? null;

const pkg = readJson(join(root, "package.json")) as {
  engines?: { node?: string };
} | null;
const hooksPath = git(["config", "--get", "core.hooksPath"]);
const warn = (message: string): Finding => ({ level: "warning", message });

const findings = [
  nodeFinding(process.version, pkg?.engines?.node),
  installFinding(
    packagesOf(readJson(join(root, "package-lock.json"))) ?? {},
    packagesOf(readJson(join(root, "node_modules", ".package-lock.json")))
  ),
  hooksFinding(hooksPath.ok ? hooksPath.out : null),
  techCoreFinding(existsSync(join(root, "..", "tech-core", "guardrails.md"))),
  fetched === false
    ? warn(
        "couldn't fetch origin (offline or signed out): the branch is measured against the last fetch"
      )
    : null,
  ...branchWarnings(branchState()).map(warn),
].filter((f): f is Finding => f !== null);

for (const f of findings) say(`env:check: ${f.level}: ${f.message}`);
const problems = findings.filter((f) => f.level === "problem").length;
if (findings.length === 0 && !quiet) say("env:check: ok");
process.exit(problems > 0 ? 1 : 0);
