// Each game's document, games/<slug>/GAME.md, held to one template
// (docs/templates/GAME.md): the template's sections in its order, and its
// figures blocks, which are generated from the game's code (the game's
// figures.ts) so that they always say what the code does. Pure:
// tools/game-docs.ts reads the files, formats and writes.

/** A game's generated blocks, by name: Markdown, from its figures.ts. */
export type Figures = Readonly<Record<string, string>>;

const START = /<!-- figures:([a-z0-9-]+) -->/g;
const end = (name: string): string => `<!-- /figures:${name} -->`;

/** The `## ` headings, in order. */
export function docSections(doc: string): string[] {
  return doc
    .split(/\r?\n/)
    .filter((line) => line.startsWith("## "))
    .map((line) => line.slice(3).trim());
}

export interface DocBlock {
  name: string;
  /** The `## ` heading it sits under, or null before the first. */
  section: string | null;
  /** Its content between the markers, or null when it is never closed. */
  content: string | null;
}

/** The figures blocks, in order. */
export function docBlocks(doc: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const match of doc.matchAll(START)) {
    const name = match[1]!;
    const from = match.index + match[0].length;
    const to = doc.indexOf(end(name), from);
    const before = docSections(doc.slice(0, match.index));
    blocks.push({
      name,
      section: before.length > 0 ? before[before.length - 1]! : null,
      content: to < 0 ? null : doc.slice(from, to),
    });
  }
  return blocks;
}

/** The doc with each block's content replaced by its figure. */
export function fillFigures(doc: string, figures: Figures): string {
  let out = doc;
  for (const block of docBlocks(doc)) {
    const figure = figures[block.name];
    if (block.content === null || figure === undefined) continue;
    const marker = `<!-- figures:${block.name} -->`;
    // A function, so that a "$" in a figure is written as it is.
    out = out.replace(
      `${marker}${block.content}${end(block.name)}`,
      () => `${marker}\n\n${figure.trim()}\n\n${end(block.name)}`
    );
  }
  return out;
}

/** The text of each section outside its blocks and HTML comments. */
function ownText(doc: string): Map<string, string> {
  const stripped = doc
    .replace(/<!-- figures:([a-z0-9-]+) -->[\s\S]*?<!-- \/figures:\1 -->/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const text = new Map<string, string>();
  let section: string | null = null;
  for (const line of stripped.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      section = line.slice(3).trim();
      text.set(section, "");
    } else if (section !== null) {
      text.set(section, `${text.get(section)!}${line.trim()}`);
    }
  }
  return text;
}

/**
 * What keeps a game's document from matching the template: its title, its
 * sections (the template's, in its order, each with text of its own besides
 * generated blocks), and its blocks (each the template's in the same section,
 * closed, once, and every one with a figure; every figure with a block).
 * Whether the blocks are current is fillFigures' business.
 */
export function docProblems(
  template: string,
  doc: string,
  figures: Figures
): string[] {
  const problems: string[] = [];
  if (!/^# \S/.test(doc)) problems.push("starts with a `# ` title");
  const want = docSections(template);
  const have = docSections(doc);
  if (want.join("\n") !== have.join("\n"))
    problems.push(
      `has the template's sections, in order: ${want.join("; ")} (it has: ${have.join("; ") || "none"})`
    );
  const text = ownText(doc);
  for (const section of want) {
    if (text.has(section) && text.get(section) === "")
      problems.push(`section "${section}" has text of its own`);
  }
  const blocks = docBlocks(doc);
  const seen = new Set<string>();
  for (const block of blocks) {
    if (seen.has(block.name))
      problems.push(`figures:${block.name} appears once`);
    seen.add(block.name);
    if (block.content === null)
      problems.push(`figures:${block.name} is closed by ${end(block.name)}`);
    if (figures[block.name] === undefined)
      problems.push(`figures:${block.name} has a figure in figures.ts`);
  }
  for (const wanted of docBlocks(template)) {
    const block = blocks.find((b) => b.name === wanted.name);
    if (!block)
      problems.push(
        `has the block figures:${wanted.name} (section "${wanted.section}")`
      );
    else if (block.section !== wanted.section)
      problems.push(
        `figures:${wanted.name} sits in section "${wanted.section}"`
      );
  }
  for (const [name, figure] of Object.entries(figures)) {
    if (!seen.has(name)) problems.push(`figures.ts's ${name} has a block`);
    if (figure.trim() === "") problems.push(`figures.ts's ${name} is empty`);
  }
  return problems;
}

// Rendering, so every game's figures read alike.

const FIGURE = /^(?:[-+−]?[\d,.]+(?:%| ×| s| pp)?|—)$/;

/** A Markdown table; columns of figures are right-aligned. */
export function mdTable(
  head: readonly string[],
  rows: readonly (readonly (string | number)[])[]
): string {
  const numeric = head.map(
    (_, i) =>
      rows.length > 0 &&
      rows.every(
        (row) => typeof row[i] === "number" || FIGURE.test(String(row[i]))
      )
  );
  const cell = (value: string | number): string =>
    typeof value === "number" ? count(value) : value.replaceAll("|", "\\|");
  const line = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`;
  return [
    line(head),
    line(head.map((_, i) => (numeric[i] ? "--:" : "---"))),
    ...rows.map((row) => line(row.map(cell))),
  ].join("\n");
}

const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

/** A number with thousands separators: 10,000. */
export const count = (n: number): string => grouped.format(n);

/** A ratio as a percentage: 0.972973 → 97.297%. */
export const percent = (ratio: number, digits = 3): string =>
  `${(ratio * 100).toFixed(digits)}%`;

/** A probability as odds: 0.004 → 1 in 250. */
export const oneIn = (p: number): string =>
  p > 0 ? `1 in ${count(Math.round(1 / p))}` : "never";

/** A duration in seconds: 8000 → 8 s. */
export const seconds = (ms: number): string => `${count(ms / 1000)} s`;

/** The fixed tables: each one's id, skin and seats. */
export function tablesTable(
  tables: readonly { id: string; skin?: string }[],
  defaultSkin: string,
  seats: number
): string {
  return mdTable(
    ["Table", "Skin", "Seats"],
    tables.map((table) => [`\`${table.id}\``, table.skin ?? defaultSkin, seats])
  );
}

/**
 * The levers: each parameter that moves the RTP, where it is, its value now,
 * one step of it, and the RTP a step down and a step up ("—" where a step
 * doesn't apply).
 */
export const leversTable = (
  rows: readonly (readonly (string | number)[])[]
): string =>
  mdTable(
    [
      "Lever",
      "In the code",
      "Now",
      "Step",
      "RTP, a step down",
      "RTP, a step up",
    ],
    rows
  );
