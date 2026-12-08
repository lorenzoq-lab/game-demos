// npm run docs:check: every game's document (games/<slug>/GAME.md) against
// the template (docs/templates/GAME.md), with its figures blocks as the
// game's figures.ts generates them now. npm run docs:write rewrites the
// blocks (and formats the document); it changes no prose. Run with tsx (it
// loads the games' code). Every game folder needs both files.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { format, resolveConfig } from "prettier";
import {
  docProblems,
  fillFigures,
  type Figures,
} from "@game-demos/shared/game-doc";
import { gameFolders } from "./lib/games.ts";
import { root, say } from "./lib/run.ts";

const write = process.argv.includes("--write");
const template = readFileSync(join(root, "docs/templates/GAME.md"), "utf8");
const problems: string[] = [];
let written = 0;

for (const game of gameFolders()) {
  const docFile = join(game.dir, "GAME.md");
  const figuresFile = join(game.dir, "figures.ts");
  const name = relative(root, docFile).replaceAll("\\", "/");
  if (!existsSync(docFile)) {
    problems.push(`${name}: missing (copy docs/templates/GAME.md)`);
    continue;
  }
  if (!existsSync(figuresFile)) {
    problems.push(`games/${game.slug}/figures.ts: missing`);
    continue;
  }
  const mod = (await import(pathToFileURL(figuresFile).href)) as {
    figures?: () => Figures;
  };
  if (typeof mod.figures !== "function") {
    problems.push(`games/${game.slug}/figures.ts: export function figures()`);
    continue;
  }
  const figures = mod.figures();
  const doc = readFileSync(docFile, "utf8");
  for (const problem of docProblems(template, doc, figures))
    problems.push(`${name}: ${problem}`);
  const options = await resolveConfig(docFile);
  const current = await format(fillFigures(doc, figures), {
    ...options,
    filepath: docFile,
  });
  if (current === doc) continue;
  if (write) {
    writeFileSync(docFile, current);
    written += 1;
  } else {
    problems.push(
      `${name}: its figures are out of date (npm run docs:write rewrites them)`
    );
  }
}

if (write) say(`docs:write: ${written} document(s) rewritten`);
for (const problem of problems) say(`docs:check: ${problem}`);
say(
  problems.length === 0
    ? "docs:check: every game's document matches the template and its code"
    : `docs:check: ${problems.length} problem(s)`
);
process.exit(problems.length === 0 ? 0 : 1);
