// npm run typecheck: tsc on each workspace, the catalog, the SDK additions and
// tools/. A workspace (a folder with a package.json) without a tsconfig.json
// fails: it would otherwise go unchecked. Every project is checked; the exit
// code is non-zero if any fails.
import { existsSync, readdirSync } from "node:fs";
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

const tsc = bin("typescript", "bin/tsc");
let failed = 0;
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
