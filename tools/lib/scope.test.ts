// scope:check's decisions, on made-up games: git's output, where each path
// stands against a scope, and which packages changed.
import { describe, expect, it } from "vitest";
import {
  changedPaths,
  classify,
  lockChanges,
  manifestChanges,
  parseScopeArgs,
  type Scope,
} from "./scope.ts";

const scope = (over: Partial<Scope> = {}): Scope => ({
  slugs: ["dice-duel"],
  approvedPaths: [],
  approvedPackages: [],
  ...over,
});

describe("changedPaths", () => {
  it("reads git status -z, both sides of a rename, and untracked files", () => {
    const out = [
      " M AGENTS.md",
      "R  games/dice-duel/b.ts",
      "games/dice-duel/a.ts",
      "?? docs/NEW.md",
      "",
    ].join("\0");
    expect(changedPaths(out)).toEqual([
      "AGENTS.md",
      "docs/NEW.md",
      "games/dice-duel/a.ts",
      "games/dice-duel/b.ts",
    ]);
  });

  it("reads nothing from a clean tree", () => {
    expect(changedPaths("")).toEqual([]);
  });
});

describe("classify", () => {
  it("puts the game's folder and route folder in scope", () => {
    expect(
      classify("games/dice-duel/rules/engine.ts", scope(), true).kind
    ).toBe("in-scope");
    expect(
      classify("apps/web/src/app/dice-duel/page.tsx", scope(), true).kind
    ).toBe("in-scope");
  });

  it("puts other games and the framework outside", () => {
    expect(classify("games/coin-flip/meta.ts", scope(), true).kind).toBe(
      "outside"
    );
    expect(classify("games/dice-duel-2/meta.ts", scope(), true).kind).toBe(
      "outside"
    );
    expect(classify("packages/shared/src/assets.ts", scope(), true).kind).toBe(
      "outside"
    );
    expect(classify("AGENTS.md", scope(), true).kind).toBe("outside");
  });

  it("sends the catalog, the docs and a clean lockfile to review", () => {
    expect(classify("catalog/index.ts", scope(), true).kind).toBe("review");
    expect(classify("docs/TODO.md", scope(), true).kind).toBe("review");
    expect(classify("package-lock.json", scope(), true).kind).toBe("review");
  });

  it("puts a lockfile with package changes, or any shared file with no games in scope, outside", () => {
    expect(classify("package-lock.json", scope(), false).kind).toBe("outside");
    expect(classify("catalog/index.ts", scope({ slugs: [] }), true).kind).toBe(
      "outside"
    );
    expect(classify("docs/TODO.md", scope({ slugs: [] }), true).kind).toBe(
      "outside"
    );
  });

  it("takes approved files and folders", () => {
    const s = scope({
      approvedPaths: ["packages/shared/src/assets.ts", "tools/"],
    });
    expect(classify("packages/shared/src/assets.ts", s, true).kind).toBe(
      "approved"
    );
    expect(classify("tools/lib/x.ts", s, true).kind).toBe("approved");
    expect(classify("packages/shared/src/skin.ts", s, true).kind).toBe(
      "outside"
    );
  });
});

describe("package changes", () => {
  const workspaces = new Set(["@casino/game-dice-duel"]);

  it("ignores workspace packages and unchanged ranges", () => {
    const before = JSON.stringify({ dependencies: { react: "19.2.6" } });
    const after = JSON.stringify({
      dependencies: { react: "19.2.6", "@casino/game-dice-duel": "*" },
    });
    expect(manifestChanges(before, after, workspaces)).toEqual([]);
  });

  it("finds an added, upgraded or removed package, and a new package.json", () => {
    const before = JSON.stringify({
      dependencies: { react: "19.2.6", zod: "4.0.0" },
    });
    const after = JSON.stringify({
      dependencies: { react: "19.3.0" },
      devDependencies: { leftpad: "1.0.0" },
    });
    expect(manifestChanges(before, after, workspaces)).toEqual(
      expect.arrayContaining([
        { name: "react", from: "19.2.6", to: "19.3.0" },
        { name: "zod", from: "4.0.0", to: undefined },
        { name: "leftpad", from: undefined, to: "1.0.0" },
      ])
    );
    expect(manifestChanges(null, after, workspaces)).toHaveLength(2);
  });

  it("finds external lockfile changes, not workspace links", () => {
    const lock = (extra: Record<string, unknown>) =>
      JSON.stringify({
        packages: {
          "": { name: "root" },
          "games/dice-duel": { name: "@casino/game-dice-duel" },
          "node_modules/react": { version: "19.2.6", resolved: "r" },
          ...extra,
        },
      });
    const before = lock({});
    expect(
      lockChanges(
        before,
        lock({
          "node_modules/@casino/game-dice-duel": {
            link: true,
            resolved: "games/dice-duel",
          },
        })
      )
    ).toEqual([]);
    expect(
      lockChanges(
        before,
        lock({ "node_modules/leftpad": { version: "1.0.0", resolved: "l" } })
      )
    ).toEqual([{ name: "leftpad", from: undefined, to: "1.0.0" }]);
  });
});

describe("parseScopeArgs", () => {
  const known = ["dice-duel", "coin-flip"];

  it("reads games, new games, none and approvals", () => {
    expect(parseScopeArgs(["dice-duel", "new:card-war"], known)).toEqual({
      scope: {
        slugs: ["dice-duel", "card-war"],
        approvedPaths: [],
        approvedPackages: [],
      },
      problems: [],
    });
    expect(
      parseScopeArgs(
        ["none", "--approved", "tools/", ".\\docs\\X.md", "package:zod"],
        known
      ).scope
    ).toEqual({
      slugs: [],
      approvedPaths: ["tools/", "docs/X.md"],
      approvedPackages: ["zod"],
    });
  });

  it("refuses an unknown game, a bad slug, no scope, or none with games", () => {
    expect(parseScopeArgs(["card-war"], known).problems).toHaveLength(1);
    expect(parseScopeArgs(["Dice_Duel"], known).problems).toHaveLength(1);
    expect(parseScopeArgs([], known).problems).toHaveLength(1);
    expect(parseScopeArgs(["none", "dice-duel"], known).problems).toHaveLength(
      1
    );
  });
});
