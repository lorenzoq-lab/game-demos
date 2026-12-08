// npm run typecheck: tsc on each workspace, the catalog, the SDK additions and
// tools/. A workspace (a folder with a package.json) without a tsconfig.json
// fails: it would otherwise go unchecked. So does a script plain Node runs
// (`node tools/<name>.ts` in package.json or a git hook) that
// tools/tsconfig.plain.json leaves out: tsc would pass syntax Node can't
// strip, and the script would fail only when run. Every project is checked;
// the exit code is non-zero if any fails.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { bin, root, runNode, say } from "./lib/run.ts";

const workspaces = ["packages", "services", "apps", "games"].flatMap(
  (group) => {
    const dir = join(root, group);
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(dir, entry.name))
      .filter((path) => existsSync(join(path, "package.json")));
  }
);
const unchecked = workspaces.filter(
  (dir) => !existsSync(join(dir, "tsconfig.json"))
);
const projects = workspaces
  .filter((dir) => !unchecked.includes(dir))
  .map((dir) => join(dir, "tsconfig.json"));
for (const extra of ["catalog", "packages/sdk/additions", "tools"]) {
  projects.push(join(root, extra, "tsconfig.json"));
}
// The scripts plain Node runs (setup, the asset wrappers).
projects.push(join(root, "tools", "tsconfig.plain.json"));

/** The tools/ scripts plain Node runs, from package.json and the hooks. */
function plainScripts(): string[] {
  const texts = [readFileSync(join(root, "package.json"), "utf8")];
  const hooks = join(root, ".husky");
  if (existsSync(hooks))
    for (const entry of readdirSync(hooks, { withFileTypes: true }))
      if (entry.isFile())
        texts.push(readFileSync(join(hooks, entry.name), "utf8"));
  const found = texts.flatMap((text) =>
    [...text.matchAll(/\bnode tools\/([\w./-]+\.ts)\b/g)].map((m) => m[1]!)
  );
  return [...new Set(found)].sort();
}
const plainConfig = JSON.parse(
  readFileSync(join(root, "tools", "tsconfig.plain.json"), "utf8").replace(
    /^\s*\/\/.*$/gm,
    ""
  )
) as { include?: string[] };
const missing = plainScripts().filter(
  (script) => !(plainConfig.include ?? []).includes(script)
);

const tsc = bin("typescript", "bin/tsc");
let failed = 0;
for (const script of missing) {
  say(
    `typecheck: tools/${script} runs on plain Node but tools/tsconfig.plain.json doesn't include it`
  );
  failed += 1;
}
for (const project of projects) {
  const name = relative(root, project).replaceAll("\\", "/");
  say(`> tsc -p ${name}`);
  if (runNode(tsc, ["-p", project]) !== 0) failed += 1;
}
for (const dir of unchecked) {
  say(
    `typecheck: ${relative(root, dir).replaceAll("\\", "/")} has a package.json but no tsconfig.json`
  );
  failed += 1;
}
say(failed === 0 ? "typecheck: all passed" : `typecheck: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
