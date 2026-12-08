// npm run scope:check -- <slug…|none> [--approved <path|folder/|package:name>…]
//   [--base <ref>] [--head <ref>]
// With no games named, the scope comes from .scope.json (gitignored), which
// the agent keeps as the user sets it:
//   { "games": ["dice-duel"],
//     "approved": [{ "what": "package:zod", "said": "<the user's words>" }] }
// A record of what the user said, printed for them to read, not proof of it.
// The changed files (by default from HEAD to the working tree, untracked files
// included; or between two refs, to check a commit or a branch) against a game
// scope (docs/DEVELOPMENT.md, section 2): in scope, to review (a game's lines
// in a shared file), approved by the user, or outside. Fails on any path
// outside, and on any external package added, removed or changed without
// approval. Not part of npm run check: only the session knows its scope.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gameFolders } from "./lib/games.ts";
import { root, say } from "./lib/run.ts";
import {
  classify,
  docNotes,
  docProse,
  lockChanges,
  lockIndex,
  manifestChanges,
  nulPaths,
  namesScope,
  parseScopeArgs,
  SCOPE_FILE,
  scopeFileArgs,
  type LockState,
  type PackageChange,
} from "./lib/scope.ts";

function git(args: readonly string[]): string | null {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  return result.status === 0 ? result.stdout : null;
}

/** A file as a ref has it, or null when it has none. */
const atRef = (ref: string, path: string): string | null =>
  git(["show", `${ref}:${path}`]);
const onDisk = (path: string): string | null =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null;

/** The repository's own package names, which are not external dependencies. */
function workspaceNames(): Set<string> {
  const names = new Set<string>();
  const dirs = ["catalog"];
  for (const group of ["apps", "games", "packages", "services"]) {
    if (!existsSync(join(root, group))) continue;
    for (const entry of readdirSync(join(root, group), { withFileTypes: true }))
      if (entry.isDirectory()) dirs.push(`${group}/${entry.name}`);
  }
  for (const dir of dirs) {
    const text = onDisk(`${dir}/package.json`);
    if (!text) continue;
    try {
      const name = (JSON.parse(text) as { name?: string }).name;
      if (name) names.add(name);
    } catch {
      // Unreadable: its own check reports it.
    }
  }
  return names;
}

/** The command line's arguments, or the scope file's before them when it names no scope. */
function scopeArgs(): string[] {
  const args = process.argv.slice(2);
  if (namesScope(args)) return args;
  const text = onDisk(SCOPE_FILE);
  if (text === null) return args;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    say(`scope:check: ${SCOPE_FILE} is not JSON`);
    process.exit(2);
  }
  const file = scopeFileArgs(json);
  if (file.problems.length > 0) {
    for (const problem of file.problems) say(`scope:check: ${problem}`);
    process.exit(2);
  }
  say(`scope:check: the scope from ${SCOPE_FILE}: ${file.args.join(" ")}`);
  for (const { what, said } of file.approvals)
    say(`  approved ${what}: "${said}"`);
  return [...file.args, ...args];
}

const { scope, range, problems } = parseScopeArgs(
  scopeArgs(),
  gameFolders().map((game) => game.slug)
);
if (problems.length > 0) {
  for (const problem of problems) say(`scope:check: ${problem}`);
  say(
    `usage: npm run scope:check -- <slug…|none> [--approved <path|folder/|package:name>…] [--base <ref>] [--head <ref>], or the scope in ${SCOPE_FILE}`
  );
  process.exit(2);
}

const before = (path: string): string | null => atRef(range.base, path);
const after = (path: string): string | null =>
  range.head ? atRef(range.head, path) : onDisk(path);

const diff = git([
  "diff",
  "--name-only",
  "-z",
  "--no-renames",
  range.base,
  ...(range.head ? [range.head] : []),
]);
// Untracked files belong to the working tree only.
const untracked = range.head
  ? ""
  : git(["ls-files", "-z", "--others", "--exclude-standard"]);
if (diff === null || untracked === null) {
  say(
    `scope:check: git couldn't compare ${range.base} with ${range.head ?? "the working tree"} (a git checkout, and refs that exist?)`
  );
  process.exit(2);
}
const paths = nulPaths(diff, untracked);

const workspaces = workspaceNames();
const locks = {
  before: lockIndex(before("package-lock.json")),
  after: lockIndex(after("package-lock.json")),
};
const packages: (PackageChange & { in: string })[] = [];
for (const path of paths.filter(
  (p) => p === "package.json" || p.endsWith("/package.json")
))
  for (const change of manifestChanges(
    before(path),
    after(path),
    locks,
    workspaces
  ))
    packages.push({ ...change, in: path });
const lock = paths.includes("package-lock.json")
  ? lockChanges(before("package-lock.json"), after("package-lock.json"))
  : [];
const unapproved = packages.filter(
  (p) => !scope.approvedPackages.includes(p.name)
);
const lockState: LockState =
  lock.length === 0
    ? "clean"
    : unapproved.length === 0 && scope.approvedPackages.length > 0
      ? "approved"
      : "changed";

const groups = {
  "in-scope": [] as string[],
  review: [] as string[],
  approved: [] as string[],
  outside: [] as string[],
};
for (const path of paths) {
  const verdict = classify(path, scope, lockState);
  groups[verdict.kind].push(
    verdict.kind === "review" ? `${path}: ${verdict.note}` : path
  );
}

say(
  `scope:check: ${range.base}..${range.head ?? "working tree"}, scope ${scope.slugs.length > 0 ? scope.slugs.join(", ") : "none"}` +
    (scope.approvedPaths.length + scope.approvedPackages.length > 0
      ? `; approved ${[...scope.approvedPaths, ...scope.approvedPackages.map((p) => `package:${p}`)].join(", ")}`
      : "")
);
if (paths.length === 0) say("  no changes");

/** In-scope paths, counted by game folder, so a new game's hundreds of files read as one line. */
const byFolder = new Map<string, number>();
for (const path of groups["in-scope"]) {
  const folder = path
    .split("/")
    .slice(0, path.startsWith("apps/") ? 5 : 2)
    .join("/");
  byFolder.set(folder, (byFolder.get(folder) ?? 0) + 1);
}
if (byFolder.size > 0) {
  say(`in scope (${groups["in-scope"].length}):`);
  for (const [folder, count] of byFolder)
    say(`  ${folder}/ (${count} ${count === 1 ? "file" : "files"})`);
}
for (const kind of ["review", "approved", "outside"] as const) {
  if (groups[kind].length === 0) continue;
  say(`${kind === "review" ? "review" : kind} (${groups[kind].length}):`);
  for (const line of groups[kind]) say(`  ${line}`);
}

const notes = docNotes(paths, scope.slugs, (path) => ({
  before: docProse(before(path)),
  after: docProse(after(path)),
}));
if (notes.length > 0) {
  say(`documents (${notes.length}):`);
  for (const note of notes) say(`  ${note}`);
}

const show = (p: PackageChange): string =>
  `${p.name} ${p.from ?? "(none)"} -> ${p.to ?? "(removed)"}`;
if (packages.length > 0) {
  say(`packages (${packages.length}):`);
  for (const p of packages)
    say(
      `  ${show(p)} in ${p.in}${scope.approvedPackages.includes(p.name) ? " (approved)" : ""}`
    );
}
if (lock.length > 0) {
  say(`package-lock.json: ${lock.length} external package entries changed:`);
  for (const p of lock.slice(0, 40)) say(`  ${show(p)}`);
  if (lock.length > 40) say(`  … and ${lock.length - 40} more`);
}

const failures: string[] = [];
if (groups.outside.length > 0)
  failures.push(`${groups.outside.length} outside the scope`);
if (unapproved.length > 0)
  failures.push(`${unapproved.length} package changes not approved`);
if (lockState === "changed")
  failures.push(
    "external packages changed in package-lock.json without an approved package"
  );
say(
  failures.length === 0
    ? "scope:check: ok"
    : `scope:check failed: ${failures.join("; ")}`
);
process.exit(failures.length === 0 ? 0 : 1);
