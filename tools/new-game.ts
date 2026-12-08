// npm run new:game -- <slug>: a new game, copied from the template game
// (catalog/template.ts) under its slug and added to the catalog. The rules,
// panel, wording and skins are the sample's, renamed, for the new game to
// replace (game-new). Writes only games/<slug>/ and the catalog's files,
// formats them and writes the new GAME.md's figures; then npm install links
// the workspace.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { TEMPLATE_GAME } from "../catalog/template.ts";
import { slugProblem } from "../packages/shared/src/paths.ts";
import { catalogEdits, scaffoldFiles, skipped } from "./lib/new-game.ts";
import { bin, posixPath, root, runNode, say } from "./lib/run.ts";

const slug = process.argv[2] ?? "";
const problem = slug
  ? slugProblem(slug)
  : "name the new game's slug: npm run new:game -- <slug>";
if (problem) {
  say(`new:game: ${problem}`);
  process.exit(2);
}
const target = join(root, "games", slug);
if (existsSync(target)) {
  say(`new:game: games/${slug} already exists`);
  process.exit(2);
}

const source = join(root, "games", TEMPLATE_GAME);
const SKIP_DIRS = new Set(["node_modules", ".next", "coverage"]);
function read(dir: string, into: Record<string, string>): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);
    const rel = posixPath(source, path);
    if (entry.isDirectory()) {
      if (!skipped(`${rel}/`)) read(path, into);
    } else if (!skipped(rel)) into[rel] = readFileSync(path, "utf8");
  }
}
const template: Record<string, string> = {};
read(source, template);

const catalogFile = (name: string): string => join(root, "catalog", name);
const catalog = catalogEdits(
  {
    index: readFileSync(catalogFile("index.ts"), "utf8"),
    cards: readFileSync(catalogFile("cards.ts"), "utf8"),
    panels: readFileSync(catalogFile("panels.ts"), "utf8"),
    pkg: readFileSync(catalogFile("package.json"), "utf8"),
  },
  TEMPLATE_GAME,
  slug
);
const game = scaffoldFiles(template, TEMPLATE_GAME, slug);
const problems = [...game.problems, ...catalog.problems];
if (problems.length > 0) {
  for (const p of problems) say(`new:game: ${p}`);
  say(
    "new:game: nothing was written; the template changed under the scaffold (tools/lib/new-game.ts)"
  );
  process.exit(1);
}

for (const [rel, text] of Object.entries(game.files)) {
  const path = join(target, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
writeFileSync(catalogFile("index.ts"), catalog.index);
writeFileSync(catalogFile("cards.ts"), catalog.cards);
writeFileSync(catalogFile("panels.ts"), catalog.panels);
writeFileSync(catalogFile("package.json"), catalog.pkg);
// The renamed text changes widths: format it, then fill the new GAME.md's tables.
const formatted = runNode(bin("prettier", "bin/prettier.cjs"), [
  "--write",
  "--log-level",
  "warn",
  `games/${slug}`,
  "catalog",
]);
const documented = runNode(bin("tsx", "dist/cli.mjs"), [
  "tools/game-docs.ts",
  "--write",
]);
if (formatted !== 0 || documented !== 0) {
  say("new:game: written, but formatting or docs:write failed: see above");
  process.exit(1);
}
say(
  `new:game: games/${slug} (${Object.keys(game.files).length} files), copied from ${TEMPLATE_GAME}, and its catalog lines.`
);
say(
  "Next: npm install (links the workspace), then npm run check; then make it the new game (game-new)."
);
