// The git workflow's decisions: how npm run sync takes in origin/development,
// and what env:check says about the branch.
import { describe, expect, it } from "vitest";
import { branchWarnings, syncPlan, type BranchState } from "./git-flow";

const state = (over: Partial<BranchState> = {}): BranchState => ({
  branch: "dice-duel/paytable",
  hasTrunk: true,
  behind: 0,
  ahead: 2,
  pushed: false,
  dirty: false,
  ...over,
});

describe("syncPlan", () => {
  it("rebases a branch that was never pushed, and merges into one that was", () => {
    expect(syncPlan(state({ behind: 3 })).action).toBe("rebase");
    expect(syncPlan(state({ behind: 3, pushed: true })).action).toBe("merge");
  });
  it("does nothing when the branch has the latest development", () => {
    expect(syncPlan(state()).action).toBe("none");
  });
  it("only fast-forwards development, and refuses one with its own commits", () => {
    expect(
      syncPlan(state({ branch: "development", behind: 1, ahead: 0 })).action
    ).toBe("fast-forward");
    expect(
      syncPlan(state({ branch: "development", behind: 1, ahead: 1 }))
    ).toMatchObject({ action: "refuse", reason: /move them to a work branch/ });
  });
  it("refuses main and staging, uncommitted changes, a detached HEAD and no trunk", () => {
    for (const over of [
      { branch: "main" },
      { branch: "staging" },
      { dirty: true },
      { branch: null },
      { hasTrunk: false },
    ])
      expect(syncPlan(state({ behind: 1, ...over })).action).toBe("refuse");
    expect(syncPlan(state({ hasTrunk: false })).reason).toMatch(
      /git push origin development/
    );
  });
});

describe("branchWarnings", () => {
  it("says nothing for a work branch with the latest development", () => {
    expect(branchWarnings(state())).toEqual([]);
    expect(branchWarnings(state({ branch: null, behind: 4 }))).toEqual([]);
  });
  it("tells a branch behind development to sync", () => {
    expect(branchWarnings(state({ behind: 4 }))).toEqual([
      "4 commit(s) behind origin/development: npm run sync",
    ]);
  });
  it("warns on main, on development with its own commits, and without a trunk", () => {
    expect(branchWarnings(state({ branch: "main", behind: 4 }))[0]).toMatch(
      /^on main, which isn't worked on: git switch -c/
    );
    expect(
      branchWarnings(state({ branch: "development", ahead: 1 }))[0]
    ).toMatch(/move them to a work branch/);
    expect(branchWarnings(state({ hasTrunk: false }))[0]).toMatch(
      /origin\/development isn't here/
    );
  });
});
