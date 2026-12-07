// guards:check's rules, each with a planted violation and the code it must let
// through. Directives and focused tests are built from pieces, so this file
// doesn't trip the check itself.
import { describe, expect, it } from "vitest";
import {
  focusProblems,
  frontmatter,
  impureEngineProblems,
  isEngineFile,
  skillProblems,
  skillTable,
  suppressionProblems,
} from "./guards.ts";

const c = "/" + "/ ";
const lint = c + "eslint-disable-next-line";
const ts = (name: string) => c + "@ts-" + name;

describe("suppressionProblems", () => {
  it("passes a reason after the directive, or on the line above", () => {
    const text = [
      `${lint} no-console -- the CLI prints`,
      "console.log(1);",
      c + "The host's blob URL: nothing to optimise.",
      `${lint} @next/next/no-img-element`,
      "<img />",
      `${ts("expect-error")} the SDK's type is too narrow`,
      "call();",
    ].join("\n");
    expect(suppressionProblems("a.tsx", text)).toEqual([]);
  });

  it("fails a directive with no reason", () => {
    const text = ["const a = 1;", `${lint} no-console`, "console.log(a);"].join(
      "\n"
    );
    expect(suppressionProblems("a.ts", text)).toEqual([
      expect.objectContaining({ path: "a.ts", line: 2 }),
    ]);
  });

  it("doesn't take another directive above as the reason", () => {
    const text = [`${lint} a`, `${lint} b`, "x();"].join("\n");
    expect(suppressionProblems("a.ts", text)).toHaveLength(2);
  });

  it("fails a bare @ts-expect-error, and @ts-ignore or @ts-nocheck always", () => {
    expect(suppressionProblems("a.ts", ts("expect-error"))).toHaveLength(1);
    expect(
      suppressionProblems("a.ts", `${c}why\n${ts("ignore")} why`)
    ).toHaveLength(1);
    expect(suppressionProblems("a.ts", ts("nocheck"))).toHaveLength(1);
  });

  it("fails a block directive without a reason", () => {
    expect(
      suppressionProblems("a.ts", "/" + "* eslint-disable *" + "/")
    ).toHaveLength(1);
    expect(
      suppressionProblems(
        "a.ts",
        "/" + "* eslint-disable no-x -- generated *" + "/"
      )
    ).toEqual([]);
  });

  it("fails a file-wide disable that names no rules, whatever its reason", () => {
    expect(
      suppressionProblems("a.ts", "/" + "* eslint-disable -- anything *" + "/")
    ).toEqual([
      expect.objectContaining({
        message: expect.stringContaining("name the rules"),
      }),
    ]);
  });
});

describe("focusProblems", () => {
  it("fails .only, .skip, .todo and the x/f forms", () => {
    const calls = [
      ["it", "only"],
      ["describe", "skip"],
      ["test", "todo"],
      ["it ", "skip"],
      ["it.concurrent", "only"],
      ["describe.sequential", "skip"],
      ["it", "skipIf"],
      ["describe", "runIf"],
    ].map(([name, how]) => `${name}.${how}(`);
    for (const call of [...calls, "x" + "it(", "f" + "describe("]) {
      expect(focusProblems("a.test.ts", `${call}"x", () => {});`)).toHaveLength(
        1
      );
    }
  });

  it("passes a conditional test with its reason on the line above, but never .skip", () => {
    const cond = [
      "  // Needs the drive's manifest.",
      "  it." + 'skipIf(!found)("x", () => {});',
    ].join("\n");
    expect(focusProblems("a.test.ts", cond)).toEqual([]);
    const plain = [
      "  // Broken for now.",
      "  it." + 'skip("x", () => {});',
    ].join("\n");
    expect(focusProblems("a.test.ts", plain)).toHaveLength(1);
  });

  it("fails a skip on the line after its test, once, on that line", () => {
    const text = [
      'describe("x", () => {',
      "  it",
      "    ." + "skip(",
      '"y", () => {});',
      "});",
    ].join("\n");
    expect(focusProblems("a.test.ts", text)).toEqual([
      expect.objectContaining({ line: 3 }),
    ]);
  });

  it("passes ordinary tests and words in comments", () => {
    const text = [
      'it("skips nothing", () => {});',
      c + "it" + ".only is banned",
      "const onlyOne = 1;",
    ].join("\n");
    expect(focusProblems("a.test.ts", text)).toEqual([]);
  });
});

describe("impureEngineProblems", () => {
  it("knows an engine file", () => {
    expect(isEngineFile("games/dice-duel/rules/engine.ts")).toBe(true);
    expect(isEngineFile("games/dice-duel/server/def.ts")).toBe(true);
    expect(isEngineFile("games/dice-duel/rules/engine.test.ts")).toBe(false);
    expect(isEngineFile("games/dice-duel/web/Panel.tsx")).toBe(false);
  });

  it("fails randomness and the clock", () => {
    for (const call of [
      "Math.random()",
      "Date.now()",
      "new Date()",
      "performance.now()",
      "crypto.randomUUID()",
      "randomInt(6)",
    ]) {
      expect(
        impureEngineProblems(
          "games/dice-duel/rules/engine.ts",
          `const x = ${call};`
        )
      ).toHaveLength(1);
    }
  });

  it("passes the RNG and time the service passes in, and comments", () => {
    const text = [
      "const roll = rng.int(6);",
      "const at = now + 30_000;",
      c + "never Math.random(): the service's RNG",
      " * Date.now() is the service's",
    ].join("\n");
    expect(
      impureEngineProblems("games/dice-duel/rules/engine.ts", text)
    ).toEqual([]);
  });
});

const skill = (name: string, description = `Do ${name}. Use when asked.`) =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n`;
const stub = (name: string, description = `Do ${name}. Use when asked.`) =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\nRead \`.agents/skills/${name}/SKILL.md\` and follow it.\n`;

describe("skills", () => {
  it("reads frontmatter and a skills table", () => {
    expect(frontmatter(skill("dice-roll"))).toEqual({
      name: "dice-roll",
      description: "Do dice-roll. Use when asked.",
    });
    expect(frontmatter("# no frontmatter")).toBeNull();
    const md = [
      "## Rules",
      "| `not-a-skill` | x |",
      "### Skills",
      "| Skill | Use |",
      "| --- | --- |",
      "| `dice-roll` | rolls |",
      "| `dice-check` | checks |",
      "## Next",
      "| `after` | x |",
    ].join("\n");
    expect(skillTable(md, "Skills")).toEqual(["dice-roll", "dice-check"]);
  });

  const good = {
    skills: [{ dir: "dice-roll", text: skill("dice-roll") }],
    stubs: [{ dir: "dice-roll", text: stub("dice-roll") }],
    tables: [{ path: "AGENTS.md", names: ["dice-roll"] }],
  };

  it("passes skills in step with their stubs and tables", () => {
    expect(skillProblems(good)).toEqual([]);
  });

  it("fails a stub that is missing, differs or points elsewhere", () => {
    expect(skillProblems({ ...good, stubs: [] })).toHaveLength(1);
    expect(
      skillProblems({
        ...good,
        stubs: [
          { dir: "dice-roll", text: stub("dice-roll", "Something else.") },
        ],
      })
    ).toHaveLength(1);
    expect(
      skillProblems({
        ...good,
        stubs: [{ dir: "dice-roll", text: skill("dice-roll") }],
      })
    ).toHaveLength(1);
    expect(
      skillProblems({
        ...good,
        stubs: [...good.stubs, { dir: "orphan", text: stub("orphan") }],
      })
    ).toHaveLength(1);
  });

  it("fails a bad name or description", () => {
    expect(
      skillProblems({
        ...good,
        skills: [{ dir: "dice-roll", text: skill("dice-rolls") }],
      }).length
    ).toBeGreaterThan(0);
    const angle = "Change games/<slug>.";
    expect(
      skillProblems({
        ...good,
        skills: [{ dir: "dice-roll", text: skill("dice-roll", angle) }],
        stubs: [{ dir: "dice-roll", text: stub("dice-roll", angle) }],
      })
    ).toHaveLength(1);
    expect(
      skillProblems({ ...good, skills: [{ dir: "dice-roll", text: "# none" }] })
    ).toHaveLength(1);
  });

  it("fails a table that leaves a skill out or lists one that doesn't exist", () => {
    expect(
      skillProblems({ ...good, tables: [{ path: "AGENTS.md", names: [] }] })
    ).toHaveLength(1);
    expect(
      skillProblems({
        ...good,
        tables: [{ path: "AGENTS.md", names: ["dice-roll", "gone"] }],
      })
    ).toHaveLength(1);
  });
});
