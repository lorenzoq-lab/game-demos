// npm run seams:check: the framework/content seam and the token rule.
//   1. Framework code (services/, packages/, tools/, apps/web outside each
//      game's route folder) never names a game: games come from the catalog.
//   2. Colours are written only where tokens are defined (the site skin and
//      the games' skins); everything else uses token classes or variables.
//   3. Each game in the catalog has its route files and no reserved paths.
// Run with tsx (it reads the catalog).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { games } from "@game-demos/catalog";
import { routeProblems } from "@game-demos/shared/routes";
import { root, say } from "./lib/run.ts";

const CODE = /\.(ts|tsx|mts|mjs|css)$/;
const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "out",
  "build",
  "dist",
  "coverage",
]);
const slugs = games.map((g) => g.meta.slug);
const posix = (path: string): string =>
  relative(root, path).replaceAll("\\", "/");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return CODE.test(name) ? [path] : [];
  });
}

const problems: string[] = [];

// 1. No game named in framework code.
const framework = ["services", "packages", "tools", "apps"].flatMap((d) =>
  files(join(root, d))
);
const gameRoute = new RegExp(`^apps/web/src/app/(${slugs.join("|")})/`);
for (const file of framework) {
  const name = posix(file);
  if (gameRoute.test(name) || name.startsWith("packages/sdk/src/")) continue;
  const text = readFileSync(file, "utf8");
  for (const slug of slugs) {
    const pattern = new RegExp(`["'\`/@-]${slug}(?![a-z0-9])`);
    if (pattern.test(text)) problems.push(`${name}: names the game ${slug}`);
  }
}

// 2. Colours only in token definitions.
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;
const TOKEN_FILES =
  /^(packages\/shared\/src\/site\.ts|games\/[^/]+\/skins\/[^/]+\.ts)$/;
const styled = [
  join(root, "apps"),
  join(root, "games"),
  join(root, "packages", "sdk", "additions"),
].flatMap(files);
for (const file of styled) {
  const name = posix(file);
  if (
    TOKEN_FILES.test(name) ||
    name.endsWith(".test.ts") ||
    name.endsWith(".test.tsx")
  )
    continue;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (COLOUR.test(line))
        problems.push(`${name}:${i + 1}: a colour outside the tokens`);
    });
}

// 3. Route files.
problems.push(...routeProblems(join(root, "apps", "web", "src", "app"), slugs));

if (problems.length > 0) {
  say(`seams:check: ${problems.length} problem(s):`);
  for (const p of problems) say(`  ${p}`);
  process.exit(1);
}
say(
  `seams:check: ok (${framework.length} framework files, ${styled.length} styled files, ${slugs.length} games)`
);
