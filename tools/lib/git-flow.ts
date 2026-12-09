// The git workflow's decisions (AGENTS.md, Git; docs/DEVELOPMENT.md, section
// 10), kept pure so they are tested: how npm run sync takes in the latest
// origin/development, and what npm run env:check says about the branch.
// Built-in modules only: both run before and without npm ci.

/** The trunk every work branch starts from and returns to. */
export const TRUNK = "development";
/** Shared branches nobody commits on; `main` takes the trunk by a person's release PR. */
export const SHARED = ["development", "staging", "main"] as const;

/** What git says about this checkout, for the decisions below. */
export interface BranchState {
  /** The current branch, or null when HEAD is detached (mid-rebase, say). */
  branch: string | null;
  /** origin/development exists here (fetched). */
  hasTrunk: boolean;
  /** Commits on origin/development that HEAD lacks. */
  behind: number;
  /** Commits on HEAD that origin/development lacks. */
  ahead: number;
  /** origin/<branch> exists: the branch has been pushed. */
  pushed: boolean;
  /** Tracked files have uncommitted changes. */
  dirty: boolean;
}

export type SyncPlan =
  | { action: "refuse"; reason: string }
  | { action: "none"; reason: string }
  | { action: "fast-forward" | "merge" | "rebase"; reason: string };

const start = `git switch -c <framework/topic or slug/topic> origin/${TRUNK}`;

/**
 * How npm run sync brings the branch up to date with origin/development: a
 * branch never pushed is rebased onto it; a pushed one merges it, as a
 * rebase would need a force push; development itself only fast-forwards.
 */
export function syncPlan(s: BranchState): SyncPlan {
  if (s.branch === null)
    return {
      action: "refuse",
      reason:
        "HEAD is detached (a rebase or merge in progress?): finish or abort it first",
    };
  if (!s.hasTrunk)
    return {
      action: "refuse",
      reason: `origin/${TRUNK} doesn't exist: a person pushes it once (git push origin ${TRUNK})`,
    };
  if (s.branch !== TRUNK && (SHARED as readonly string[]).includes(s.branch))
    return {
      action: "refuse",
      reason: `${s.branch} isn't worked on: start a work branch: ${start}`,
    };
  if (s.dirty)
    return {
      action: "refuse",
      reason:
        "there are uncommitted changes: commit them on this branch, or ask the user, first",
    };
  if (s.behind === 0)
    return {
      action: "none",
      reason: `${s.branch} already has the latest origin/${TRUNK}`,
    };
  if (s.branch === TRUNK)
    return s.ahead > 0
      ? {
          action: "refuse",
          reason: `${TRUNK} has ${s.ahead} commit(s) origin/${TRUNK} lacks: move them to a work branch (${start}), then reset ${TRUNK}`,
        }
      : {
          action: "fast-forward",
          reason: `${TRUNK} fast-forwards to origin/${TRUNK}`,
        };
  return s.pushed
    ? {
        action: "merge",
        reason: `${s.branch} was pushed, so it merges origin/${TRUNK} (${s.behind} new)`,
      }
    : {
        action: "rebase",
        reason: `${s.branch} was never pushed, so it is rebased onto origin/${TRUNK} (${s.behind} new)`,
      };
}

/** What env:check says about the branch: warnings only, never a failure. */
export function branchWarnings(s: BranchState): string[] {
  if (s.branch === null) return [];
  if (!s.hasTrunk)
    return [
      `origin/${TRUNK} isn't here: fetch it (git fetch origin), or a person pushes it once`,
    ];
  if (s.branch !== TRUNK && (SHARED as readonly string[]).includes(s.branch))
    return [`on ${s.branch}, which isn't worked on: ${start}`];
  if (s.branch === TRUNK && s.ahead > 0)
    return [
      `${s.ahead} commit(s) on ${TRUNK} that origin/${TRUNK} lacks: move them to a work branch`,
    ];
  return s.behind > 0
    ? [`${s.behind} commit(s) behind origin/${TRUNK}: npm run sync`]
    : [];
}
