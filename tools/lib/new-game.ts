// What npm run new:game does, as pure functions over file texts: copy the
// template game (catalog/template.ts) under a new slug, without its asset
// files, and add the new game's lines to the catalog. tools/new-game.ts reads
// and writes the disk. Every edit must find its anchor exactly once, so a
// change to the template that breaks one fails new-game.test.ts in npm run
// check rather than a scaffold later.

/** A slug's names in code: dice-duel -> diceDuel, DiceDuel. */
export function slugNames(slug: string): { camel: string; pascal: string } {
  const words = slug.split("-");
  const pascal = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join("");
  return { camel: pascal[0]!.toLowerCase() + pascal.slice(1), pascal };
}

/** The template's name in every form (its slug, camelCase and PascalCase), replaced by the new slug's. */
export function renameText(text: string, from: string, to: string): string {
  const a = slugNames(from);
  const b = slugNames(to);
  return text
    .replaceAll(a.pascal, b.pascal)
    .replace(new RegExp(`${a.camel}(?=[A-Z])`, "g"), b.camel)
    .replaceAll(from, to);
}

/** Paths of the template not copied: its asset files and its notes. */
export const skipped = (path: string): boolean =>
  path.startsWith("assets/") ||
  path === "assets.lock.json" ||
  path === "NOTES.md";

/** Replaces `find` with `replace` in `text`, or records why it can't (not exactly once). */
function edit(
  problems: string[],
  where: string,
  text: string,
  find: string,
  replace: string
): string {
  const count = text.split(find).length - 1;
  if (count !== 1) {
    problems.push(`${where}: expected "${find.trim()}" once, found ${count}`);
    return text;
  }
  return text.replace(find, () => replace);
}

const NOTES = (slug: string): string => `# ${slug}: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## Where it comes from

Scaffolded from the framework's sample game by \`npm run new:game\`: its rules, panel, skins, wording and documents are
the sample's, renamed, to be replaced with this game's.

## What has run

Nothing yet.

## Left to do

- Replace the sample's rules, panel, wording, skins, thumbnail and \`GAME.md\` with this game's.
`;

/**
 * The new game's files from the template's (paths relative to the game's
 * folder), renamed and without asset files: the panel's felt and the second
 * skin's swap of it go, since the new game has no asset keys yet.
 */
export function scaffoldFiles(
  template: Readonly<Record<string, string>>,
  from: string,
  slug: string
): { files: Record<string, string>; problems: string[] } {
  const problems: string[] = [];
  const files: Record<string, string> = {};
  const { pascal } = slugNames(from);
  for (const [path, text] of Object.entries(template)) {
    if (skipped(path)) continue;
    let out = text;
    if (path === "package.json") {
      out = edit(
        problems,
        path,
        out,
        `    "./assets": "./assets/assets.ts",\n`,
        ""
      );
      out = edit(
        problems,
        path,
        out,
        `,\n    "./asset-keys": "./assets/keys.ts"\n`,
        "\n"
      );
    }
    if (path === `web/${pascal}Panel.tsx`) {
      out = edit(
        problems,
        path,
        out,
        `import { FELT } from "../assets/keys";\n`,
        ""
      );
      out = edit(
        problems,
        path,
        out,
        `  assets,\n}: PanelProps`,
        `}: PanelProps`
      );
      out = edit(
        problems,
        path,
        out,
        "const felt = assets.file(FELT);",
        "const felt: string | null = null; // a preloaded key, through the panel's assets, once the game has asset keys"
      );
    }
    if (path.startsWith("skins/") && out.includes("files: {")) {
      out = out.replace(/\n {2}files: \{[^}]*\},/, "");
    }
    files[renameText(path, from, slug)] = renameText(out, from, slug);
  }
  files["NOTES.md"] = NOTES(slug);
  return { files, problems };
}

/** The catalog's files with the new game's lines added, after the template's. */
export function catalogEdits(
  catalog: Readonly<{
    index: string;
    cards: string;
    panels: string;
    pkg: string;
  }>,
  from: string,
  slug: string
): {
  index: string;
  cards: string;
  panels: string;
  pkg: string;
  problems: string[];
} {
  const problems: string[] = [];
  const a = slugNames(from);
  const b = slugNames(slug);
  const quoted = (s: string): string => (s.includes("-") ? `"${s}"` : s);

  let index = catalog.index;
  index = edit(
    problems,
    "catalog/index.ts",
    index,
    `import type { GameEntry } from "@game-demos/shared/game";`,
    [
      `import { ${b.camel}Plugin } from "@casino/game-${slug}";`,
      `import { en_US as ${b.camel}Wording } from "@casino/game-${slug}/i18n";`,
      `import { ${b.camel}Meta } from "@casino/game-${slug}/meta";`,
      `import { ${b.camel}Skins } from "@casino/game-${slug}/skins";`,
      `import type { GameEntry } from "@game-demos/shared/game";`,
    ].join("\n")
  );
  index = edit(
    problems,
    "catalog/index.ts",
    index,
    "\n];\n",
    `\n  {\n    plugin: ${b.camel}Plugin,\n    meta: ${b.camel}Meta,\n    skins: ${b.camel}Skins,\n    dictionary: ${b.camel}Wording,\n  },\n];\n`
  );

  let cards = catalog.cards;
  cards = edit(
    problems,
    "catalog/cards.ts",
    cards,
    `import ${a.camel}Thumbnail from "@casino/game-${from}/thumbnail.svg";\n`,
    `import ${a.camel}Thumbnail from "@casino/game-${from}/thumbnail.svg";\nimport ${b.camel}Thumbnail from "@casino/game-${slug}/thumbnail.svg";\n`
  );
  cards = edit(
    problems,
    "catalog/cards.ts",
    cards,
    "\n};\n",
    `\n  ${quoted(slug)}: ${b.camel}Thumbnail,\n};\n`
  );

  const panels = edit(
    problems,
    "catalog/panels.ts",
    catalog.panels,
    "\n};\n",
    `\n  ${quoted(slug)}: () =>\n    import("@casino/game-${slug}/web").then((m) => m.${b.pascal}Panel),\n};\n`
  );

  let pkg = catalog.pkg;
  try {
    const json = JSON.parse(pkg) as { dependencies: Record<string, string> };
    json.dependencies[`@casino/game-${slug}`] = "*";
    pkg = `${JSON.stringify(json, null, 2)}\n`;
  } catch {
    problems.push("catalog/package.json: not JSON");
  }
  return { index, cards, panels, pkg, problems };
}
