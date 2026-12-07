// npm run sdk:diff: compares packages/sdk with VCW's committed packages/sdk
// (at HEAD, or --ref <ref>). Fails on any file that differs or exists on one
// side only; SOURCE.md and additions/ are ours and are skipped. Line endings
// are normalised. If VCW is not checked out beside this repository (or at
// VCW_DIR), it says so and passes.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { root, say } from "./lib/run.ts";

const vcw = resolve(
  process.env.VCW_DIR ?? join(root, "..", "virtual-casino-world")
);
const refFlag = process.argv.indexOf("--ref");
const ref = refFlag >= 0 ? process.argv[refFlag + 1] : "HEAD";
const sdk = join(root, "packages", "sdk");
const ours = new Set(["SOURCE.md"]);
const ourDirs = new Set(["additions", "node_modules"]);

function git(args: readonly string[]): string {
  const result = spawnSync("git", ["-C", vcw, ...args], { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
  }
  return result.stdout;
}

function localFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return ourDirs.has(entry.name) ? [] : localFiles(path);
    const name = relative(sdk, path).replaceAll("\\", "/");
    return ours.has(name) ? [] : [name];
  });
}

const lf = (text: string): string => text.replaceAll("\r\n", "\n");

if (!ref) {
  say("sdk:diff: --ref needs a value");
  process.exit(1);
}
if (!existsSync(join(vcw, ".git"))) {
  say(`sdk:diff: skipped, VCW is not at ${vcw} (set VCW_DIR)`);
  process.exit(0);
}

const theirs = git(["ls-tree", "-r", "--name-only", ref, "--", "packages/sdk/"])
  .split("\n")
  .filter(Boolean)
  .map((path) => path.slice("packages/sdk/".length));
const mine = localFiles(sdk);
const problems: string[] = [];

for (const name of theirs) {
  const local = join(sdk, name);
  if (!existsSync(local)) {
    problems.push(`only in VCW: ${name}`);
    continue;
  }
  const remote = git(["show", `${ref}:packages/sdk/${name}`]);
  if (lf(remote) !== lf(readFileSync(local, "utf8")))
    problems.push(`differs: ${name}`);
}
for (const name of mine) {
  if (!theirs.includes(name)) problems.push(`only here: ${name}`);
}

const commit = git(["rev-parse", "--short", ref]).trim();
if (problems.length === 0) {
  say(
    `sdk:diff: packages/sdk matches VCW ${ref} (${commit}), ${theirs.length} files`
  );
  process.exit(0);
}
say(`sdk:diff: packages/sdk differs from VCW ${ref} (${commit}):`);
for (const line of problems) say(`  ${line}`);
say(
  "Update the copy and packages/sdk/SOURCE.md, or move our changes to additions/."
);
process.exit(1);
