// scope:check's decisions, on made-up games: git's output, where each path
// stands against a scope, and which packages changed.
import { describe, expect, it } from "vitest";
import {
  classify,
  docNotes,
  docProse,
  lockChanges,
  lockIndex,
  manifestChanges,
  nulPaths,
  namesScope,
  parseScopeArgs,
  scopeFileArgs,
  type Scope,
} from "./scope.ts";

const scope = (over: Partial<Scope> = {}): Scope => ({
  slugs: ["dice-duel"],
  approvedPaths: [],
  approvedPackages: [],
  ...over,
});

describe("nulPaths", () => {
  it("reads NUL-separated git output, each path once, sorted", () => {
    const diff = ["games/dice-duel/b.ts", "AGENTS.md", ""].join("\0");
    const untracked = ["docs/NEW.md", "AGENTS.md", ""].join("\0");
    expect(nulPaths(diff, untracked)).toEqual([
      "AGENTS.md",
      "docs/NEW.md",
      "games/dice-duel/b.ts",
    ]);
  });

  it("reads nothing from no changes", () => {
    expect(nulPaths("", "")).toEqual([]);
  });
});

describe("classify", () => {
  it("puts the game's folder in scope", () => {
    expect(
      classify("games/dice-duel/rules/engine.ts", scope(), "clean").kind
    ).toBe("in-scope");
  });

  it("puts other games and the framework outside", () => {
    expect(classify("games/coin-flip/meta.ts", scope(), "clean").kind).toBe(
      "outside"
    );
    expect(classify("games/dice-duel-2/meta.ts", scope(), "clean").kind).toBe(
      "outside"
    );
    expect(
      classify("packages/shared/src/assets.ts", scope(), "clean").kind
    ).toBe("outside");
    expect(classify("AGENTS.md", scope(), "clean").kind).toBe("outside");
  });

  it("sends the catalog and a clean lockfile to review, and the docs outside", () => {
    expect(classify("catalog/index.ts", scope(), "clean").kind).toBe("review");
    expect(classify("docs/TODO.md", scope(), "clean").kind).toBe("outside");
    expect(classify("games/dice-duel/NOTES.md", scope(), "clean").kind).toBe(
      "in-scope"
    );
    expect(classify("package-lock.json", scope(), "clean").kind).toBe("review");
  });

  it("sends a game's own manifest and compiler options to review", () => {
    for (const file of ["package.json", "tsconfig.json"]) {
      expect(classify(`games/dice-duel/${file}`, scope(), "clean")).toEqual({
        kind: "review",
        note: expect.stringContaining("read the diff"),
      });
    }
  });

  it("sends a lockfile that changed with an approved package to review, not through", () => {
    expect(
      classify("package-lock.json", scope({ slugs: [] }), "approved")
    ).toEqual({
      kind: "review",
      note: expect.stringContaining("check each comes from it"),
    });
  });

  it("puts a lockfile with package changes, or any shared file with no games in scope, outside", () => {
    expect(classify("package-lock.json", scope(), "changed").kind).toBe(
      "outside"
    );
    expect(
      classify("catalog/index.ts", scope({ slugs: [] }), "clean").kind
    ).toBe("outside");
    expect(classify("docs/TODO.md", scope({ slugs: [] }), "clean").kind).toBe(
      "outside"
    );
  });

  it("takes approved files and folders", () => {
    const s = scope({
      approvedPaths: ["packages/shared/src/assets.ts", "tools/"],
    });
    expect(classify("packages/shared/src/assets.ts", s, "clean").kind).toBe(
      "approved"
    );
    expect(classify("tools/lib/x.ts", s, "clean").kind).toBe("approved");
    expect(classify("packages/shared/src/skin.ts", s, "clean").kind).toBe(
      "outside"
    );
  });
});

describe("docNotes", () => {
  const doc = (prose: string, figure: string): string =>
    `# Dice duel

${prose}

<!-- figures:rtp -->

${figure}

<!-- /figures:rtp -->
`;
  /** The documents before and after, by path; any other is the same on both sides. */
  const docs =
    (changes: Record<string, [string, string]>) =>
    (path: string): { before: string | null; after: string | null } => {
      const [before, after] = changes[path] ?? [
        doc("same", "1"),
        doc("same", "1"),
      ];
      return { before: docProse(before), after: docProse(after) };
    };

  it("names a game whose rules changed while its document's prose didn't", () => {
    expect(
      docNotes(
        [
          "games/dice-duel/rules/engine.ts",
          "games/dice-duel/rules/engine.test.ts",
          "games/dice-duel/meta.ts",
          "games/dice-duel/GAME.md",
          "games/coin-flip/rules/engine.ts",
        ],
        ["dice-duel", "coin-flip"],
        docs({
          // docs:write rewrote a figure; nobody touched the prose.
          "games/dice-duel/GAME.md": [
            doc("Pays 1 to 1.", "97%"),
            doc("Pays 1 to 1.", "95%"),
          ],
        })
      )
    ).toEqual([
      "games/dice-duel/GAME.md's prose unchanged while rules/engine.ts, meta.ts changed: reread its sections against the change",
      "games/coin-flip/GAME.md's prose unchanged while rules/engine.ts changed: reread its sections against the change",
    ]);
  });

  it("says nothing when the prose changed too, or only tests and the panel did", () => {
    expect(
      docNotes(
        ["games/dice-duel/rules/engine.ts", "games/dice-duel/GAME.md"],
        ["dice-duel"],
        docs({
          "games/dice-duel/GAME.md": [
            doc("Pays 1 to 1.", "97%"),
            doc("Pays 2 to 1.", "130%"),
          ],
        })
      )
    ).toEqual([]);
    expect(
      docNotes(
        [
          "games/dice-duel/rules/engine.test.ts",
          "games/dice-duel/web/Panel.tsx",
        ],
        ["dice-duel"],
        docs({})
      )
    ).toEqual([]);
  });
});

describe("package changes", () => {
  const lock = (extra: Record<string, unknown> = {}) =>
    JSON.stringify({
      packages: {
        "": { name: "root" },
        "games/coin-flip": { name: "@casino/game-coin-flip" },
        "node_modules/@casino/game-coin-flip": {
          link: true,
          resolved: "games/coin-flip",
        },
        "node_modules/react": { version: "19.2.6", resolved: "r" },
        "node_modules/jsdom": { version: "29.1.1", resolved: "j" },
        ...extra,
      },
    });
  const same = { before: lockIndex(lock()), after: lockIndex(lock()) };
  const game = JSON.stringify({
    dependencies: { "@casino/game-coin-flip": "*" },
    devDependencies: { react: "19.2.6", jsdom: "29.1.1" },
  });

  it("indexes a lockfile: packages, versions and workspaces", () => {
    const index = lockIndex(lock());
    expect([...index.names].sort()).toEqual(["jsdom", "react"]);
    expect(index.installed.has("react@19.2.6")).toBe(true);
    expect([...index.workspaces]).toContain("@casino/game-coin-flip");
    expect(lockIndex(null).names.size).toBe(0);
  });

  it("doesn't count a new game's packages the lockfile already installs", () => {
    expect(manifestChanges(null, game, same)).toEqual([]);
  });

  it("doesn't count a removed game, its workspace or its packages", () => {
    const catalogBefore = JSON.stringify({
      dependencies: { "@casino/game-coin-flip": "*" },
    });
    expect(manifestChanges(game, null, same)).toEqual([]);
    expect(manifestChanges(catalogBefore, "{}", same)).toEqual([]);
  });

  it("counts any spec that isn't an exact version, even for an installed package", () => {
    for (const spec of ["*", "^19.2.6", "latest", "github:someone/react"]) {
      const after = JSON.stringify({
        dependencies: { "@casino/game-coin-flip": "*" },
        devDependencies: { react: spec, jsdom: "29.1.1" },
      });
      expect(manifestChanges(game, after, same)).toEqual([
        { name: "react", from: "19.2.6", to: spec },
      ]);
    }
  });

  it("counts a package the install didn't have, a new version, and one removed from the install", () => {
    const after = JSON.stringify({
      devDependencies: { react: "19.3.0", jsdom: "29.1.1", leftpad: "1.0.0" },
    });
    expect(manifestChanges(game, after, same)).toEqual(
      expect.arrayContaining([
        { name: "react", from: "19.2.6", to: "19.3.0" },
        { name: "leftpad", from: undefined, to: "1.0.0" },
      ])
    );
    const gone = {
      before: lockIndex(lock()),
      after: lockIndex(lock({ "node_modules/jsdom": undefined })),
    };
    const withoutJsdom = JSON.stringify({
      devDependencies: { react: "19.2.6" },
    });
    expect(manifestChanges(game, withoutJsdom, gone)).toEqual([
      { name: "jsdom", from: "29.1.1", to: undefined },
    ]);
  });

  it("finds external lockfile changes, not workspace links", () => {
    const before = lock();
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
      range: { base: "HEAD", head: null },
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

  it("reads a range to compare, anywhere in the arguments", () => {
    expect(
      parseScopeArgs(
        [
          "--base",
          "main",
          "dice-duel",
          "--approved",
          "tools/",
          "--head",
          "topic",
        ],
        known
      )
    ).toMatchObject({
      scope: { slugs: ["dice-duel"], approvedPaths: ["tools/"] },
      range: { base: "main", head: "topic" },
      problems: [],
    });
    expect(parseScopeArgs(["dice-duel", "--base"], known).problems).toEqual([
      "--base needs a git ref",
    ]);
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

describe("the scope file", () => {
  it("turns games and approvals into arguments, keeping the user's words", () => {
    const file = scopeFileArgs({
      games: ["dice-duel"],
      approved: [
        { what: "tools/", said: "yes, change the tools" },
        { what: "package:zod", said: "add zod" },
      ],
    });
    expect(file.problems).toEqual([]);
    expect(file.args).toEqual([
      "dice-duel",
      "--approved",
      "tools/",
      "package:zod",
    ]);
    expect(file.approvals.map((a) => a.said)).toEqual([
      "yes, change the tools",
      "add zod",
    ]);
  });

  it("reads no games as none", () => {
    expect(scopeFileArgs({ games: [] }).args).toEqual(["none"]);
  });

  it("refuses an approval without the user's words, and a bad shape", () => {
    expect(
      scopeFileArgs({ games: [], approved: [{ what: "tools/", said: " " }] })
        .problems
    ).toEqual([".scope.json: tools/: no words of the user's (said)"]);
    expect(scopeFileArgs({ games: "dice-duel" }).problems).toHaveLength(1);
    expect(scopeFileArgs(null).problems).toHaveLength(1);
  });

  it("is read only when the command line names no scope", () => {
    expect(namesScope([])).toBe(false);
    expect(namesScope(["--base", "HEAD~1", "--head", "HEAD"])).toBe(false);
    expect(namesScope(["none"])).toBe(true);
    expect(namesScope(["--base", "main", "dice-duel"])).toBe(true);
  });
});
