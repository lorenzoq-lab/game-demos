// npm run typecheck: tsc on each workspace that has a tsconfig.json, and on
// the catalog, the SDK additions and tools/. Every project is checked; the exit code is non-zero if any fails.
import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { bin, root, runNode, say } from "./lib/run.ts";

const projects = ["packages", "services", "apps", "games"].flatMap((group) => {
  const dir = join(root, group);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(dir, entry.name, "tsconfig.json"))
    .filter((path) => existsSync(path));
});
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
say(failed === 0 ? "typecheck: all passed" : `typecheck: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
