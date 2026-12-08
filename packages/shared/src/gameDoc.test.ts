import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  docBlocks,
  docProblems,
  docSections,
  fillFigures,
  mdTable,
  oneIn,
  percent,
} from "./gameDoc";

const template = readFileSync(
  new URL("../../../docs/templates/GAME.md", import.meta.url),
  "utf8"
);

const figures = {
  limits: "limits table",
  payouts: "payouts table",
  rtp: "rtp table",
  levers: "levers table",
};

/** A document filled in from the template: prose in each section. */
const written = template
  .replace(/^# .*$/m, "# A game")
  .replace(/<!--(?! figures:| \/figures:)[\s\S]*?-->/g, "Some prose.");

describe("the template", () => {
  it("has the sections and blocks every game's document follows", () => {
    expect(docSections(template)).toEqual([
      "1. Overview",
      "2. Mechanics",
      "3. Bets, limits and tables",
      "4. Payouts",
      "5. RTP",
      "6. RTP levers",
    ]);
    expect(docBlocks(template).map((b) => [b.name, b.section])).toEqual([
      ["limits", "3. Bets, limits and tables"],
      ["payouts", "4. Payouts"],
      ["rtp", "5. RTP"],
      ["levers", "6. RTP levers"],
    ]);
  });
});

describe("docProblems", () => {
  it("passes a document written from the template", () => {
    expect(docProblems(template, written, figures)).toEqual([]);
  });

  it("asks for the title, the sections in order and prose in each", () => {
    const untitled = written.replace("# A game", "A game");
    expect(docProblems(template, untitled, figures)).toEqual([
      "starts with a `# ` title",
    ]);
    const swapped = written
      .replace("## 1. Overview", "## X")
      .replace("## 2. Mechanics", "## 1. Overview")
      .replace("## X", "## 2. Mechanics");
    expect(docProblems(template, swapped, figures)[0]).toMatch(
      /has the template's sections, in order/
    );
    const bare = written.replace(
      /## 2\. Mechanics\s+Some prose\./,
      "## 2. Mechanics\n\n<!-- to do -->"
    );
    expect(docProblems(template, bare, figures)).toEqual([
      'section "2. Mechanics" has text of its own',
    ]);
  });

  it("asks for every block, in its section, closed, with a figure", () => {
    const { levers: _, ...noLevers } = figures;
    expect(docProblems(template, written, noLevers)).toEqual([
      "figures:levers has a figure in figures.ts",
    ]);
    expect(docProblems(template, written, { ...figures, extra: "x" })).toEqual([
      "figures.ts's extra has a block",
    ]);
    const moved = written
      .replace("<!-- figures:rtp -->\n<!-- /figures:rtp -->", "")
      .replace(
        "## 6. RTP levers",
        "## 6. RTP levers\n\n<!-- figures:rtp -->\n<!-- /figures:rtp -->"
      );
    expect(docProblems(template, moved, figures)).toEqual([
      'figures:rtp sits in section "5. RTP"',
    ]);
    const open = written.replace("<!-- /figures:payouts -->", "");
    expect(docProblems(template, open, figures)).toEqual([
      "figures:payouts is closed by <!-- /figures:payouts -->",
    ]);
  });
});

describe("fillFigures", () => {
  it("replaces each block's content and nothing else", () => {
    const filled = fillFigures(written, figures);
    expect(filled).toContain(
      "<!-- figures:rtp -->\n\nrtp table\n\n<!-- /figures:rtp -->"
    );
    expect(fillFigures(filled, figures)).toBe(filled);
    expect(fillFigures(filled, { ...figures, rtp: "new" })).toContain(
      "<!-- figures:rtp -->\n\nnew\n\n<!-- /figures:rtp -->"
    );
    expect(fillFigures(written, { ...figures, rtp: "$& and $1" })).toContain(
      "<!-- figures:rtp -->\n\n$& and $1\n\n<!-- /figures:rtp -->"
    );
    expect(filled.replace(/<!-- figures[\s\S]*?\/figures:\w+ -->/g, "")).toBe(
      written.replace(/<!-- figures[\s\S]*?\/figures:\w+ -->/g, "")
    );
  });
});

describe("rendering", () => {
  it("aligns figures right and escapes pipes", () => {
    expect(
      mdTable(
        ["Bet", "Pays", "RTP"],
        [
          ["a|b", 1000, "97.297%"],
          ["c", 35, "100.000%"],
        ]
      )
    ).toBe(
      [
        "| Bet | Pays | RTP |",
        "| --- | --: | --: |",
        "| a\\|b | 1,000 | 97.297% |",
        "| c | 35 | 100.000% |",
      ].join("\n")
    );
  });

  it("writes ratios and odds", () => {
    expect(percent(36 / 37)).toBe("97.297%");
    expect(oneIn(0.004)).toBe("1 in 250");
    expect(oneIn(0)).toBe("never");
  });
});
