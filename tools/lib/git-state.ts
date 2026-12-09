// Reads the branch state the git workflow's decisions need (tools/lib/
// git-flow.ts) from git, and fetches origin without ever asking for a
// sign-in. Shared by npm run sync and npm run env:check. Built-in modules only.
import { spawnSync } from "node:child_process";
import { TRUNK, type BranchState } from "./git-flow.ts";
import { root } from "./run.ts";

/** Never prompt: a fetch that needs a sign-in fails instead of waiting. */
const quietEnv = {
  ...process.env,
  GIT_TERMINAL_PROMPT: "0",
  GCM_INTERACTIVE: "never",
};

/** Runs git in the repository; returns its exit code and trimmed output. */
export function git(
  args: readonly string[],
  options: { timeout?: number; inherit?: boolean } = {}
): { ok: boolean; out: string } {
  const r = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    env: quietEnv,
    timeout: options.timeout,
    stdio: options.inherit ? "inherit" : "pipe",
  });
  return {
    ok: r.status === 0,
    out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim(),
  };
}

/** Fetches origin (with prune); false when it couldn't (offline, signed out). */
export const fetchOrigin = (timeout = 20000): boolean =>
  git(["fetch", "--quiet", "--prune", "origin"], { timeout }).ok;

const count = (range: string): number =>
  Number(git(["rev-list", "--count", range]).out) || 0;

/** The current branch's state against origin/development. */
export function branchState(): BranchState {
  const head = git(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  const branch = head.ok ? head.out : null;
  const hasTrunk = git([
    "rev-parse",
    "--verify",
    "--quiet",
    `refs/remotes/origin/${TRUNK}`,
  ]).ok;
  const pushed =
    branch !== null &&
    git(["rev-parse", "--verify", "--quiet", `refs/remotes/origin/${branch}`])
      .ok;
  const dirty =
    git(["status", "--porcelain", "--untracked-files=no"]).out.length > 0;
  return {
    branch,
    hasTrunk,
    behind: hasTrunk ? count(`HEAD..origin/${TRUNK}`) : 0,
    ahead: hasTrunk ? count(`origin/${TRUNK}..HEAD`) : 0,
    pushed,
    dirty,
  };
}
