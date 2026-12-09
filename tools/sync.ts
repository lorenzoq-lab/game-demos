// npm run sync: takes in the latest origin/development at the start of a
// session or task (AGENTS.md, Git). Fetches origin, then rebases a work branch
// that was never pushed onto origin/development, merges it into one that was
// (a rebase would need a force push), or fast-forwards development itself.
// Refuses on main or staging, with uncommitted changes, or mid-rebase. Stops on
// a conflict and says how to finish or undo it. Then runs env:check, since the
// packages may have changed. Built-in modules only.
import { syncPlan, TRUNK } from "./lib/git-flow.ts";
import { branchState, fetchOrigin, git } from "./lib/git-state.ts";
import { runNode, say } from "./lib/run.ts";

if (!fetchOrigin())
  say(
    "sync: couldn't fetch origin (offline or signed out): using the last fetch"
  );

const plan = syncPlan(branchState());
say(`sync: ${plan.reason}`);
if (plan.action === "refuse") process.exit(1);
if (plan.action === "none") process.exit(runNode("tools/env-check.ts", []));

const upstream = `origin/${TRUNK}`;
const args =
  plan.action === "fast-forward"
    ? ["merge", "--ff-only", upstream]
    : plan.action === "merge"
      ? ["merge", "--no-edit", upstream]
      : ["rebase", upstream];
if (!git(args, { inherit: true }).ok) {
  const verb = plan.action === "rebase" ? "rebase" : "merge";
  say(
    `sync: the ${verb} stopped on conflicts: resolve them, git add the files, then git ${verb} --continue; or git ${verb} --abort to undo it. Ask the user when a conflict isn't clearly yours to settle.`
  );
  process.exit(1);
}
say(`sync: done (${plan.action})`);
process.exit(runNode("tools/env-check.ts", []));
