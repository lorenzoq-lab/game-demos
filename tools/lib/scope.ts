// What scope:check decides (docs/DEVELOPMENT.md, sections 2 to 4): which
// changed paths a session's game scope covers, and which packages changed.
// Pure: tools/scope-check.ts asks git.

export type Scope = {
  /** The games in scope, by slug (a new game's too). */
  slugs: readonly string[];
  /** Paths the user approved, files or folders ending in "/". */
  approvedPaths: readonly string[];
  /** Packages the user approved adding, removing or changing. */
  approvedPackages: readonly string[];
};

export type Verdict =
  | { kind: "in-scope" }
  | { kind: "review"; note: string }
  | { kind: "approved" }
  | { kind: "outside" };

/** The files of the catalog a game's own entry lives in. */
const CATALOG = [
  "catalog/index.ts",
  "catalog/cards.ts",
  "catalog/package.json",
];
/** Docs where a game has its own section. */
const GAME_DOCS = ["docs/ARCHITECTURE.md", "docs/TODO.md"];

/** Parses `git status --porcelain=v1 -z` output into the paths it names (both sides of a rename). */
export function changedPaths(porcelain: string): string[] {
  const parts = porcelain.split("\0");
  const paths: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i]!;
    if (entry.length < 4) continue;
    const status = entry.slice(0, 2);
    paths.push(entry.slice(3));
    // A rename or copy is followed by its original path.
    if (status.includes("R") || status.includes("C")) {
      const from = parts[i + 1];
      if (from) paths.push(from);
      i += 1;
    }
  }
  return [...new Set(paths)].sort();
}

function approved(path: string, scope: Scope): boolean {
  return scope.approvedPaths.some((entry) =>
    entry.endsWith("/") ? path.startsWith(entry) : path === entry
  );
}

/** Where a changed path stands against the scope. `lockClean`: the lockfile changed no external package. */
export function classify(
  path: string,
  scope: Scope,
  lockClean: boolean
): Verdict {
  if (approved(path, scope)) return { kind: "approved" };
  for (const slug of scope.slugs) {
    if (
      path.startsWith(`games/${slug}/`) ||
      path.startsWith(`apps/web/src/app/${slug}/`)
    )
      return { kind: "in-scope" };
  }
  const games = scope.slugs.join(", ");
  if (scope.slugs.length > 0 && CATALOG.includes(path))
    return { kind: "review", note: `only the lines of ${games}` };
  if (scope.slugs.length > 0 && GAME_DOCS.includes(path))
    return { kind: "review", note: `only the sections and items of ${games}` };
  if (path === "package-lock.json" && lockClean) {
    return scope.slugs.length > 0
      ? { kind: "review", note: "workspace lines only, no package changed" }
      : { kind: "outside" };
  }
  return { kind: "outside" };
}

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
] as const;

export type PackageChange = { name: string; from?: string; to?: string };

type Manifest = Partial<
  Record<(typeof DEPENDENCY_FIELDS)[number], Record<string, string>>
>;

function parse(text: string | null): Record<string, unknown> {
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** External packages a package.json adds, removes or changes; `workspaces` are the repository's own packages. */
export function manifestChanges(
  before: string | null,
  after: string | null,
  workspaces: ReadonlySet<string>
): PackageChange[] {
  const deps = (text: string | null): Map<string, string> => {
    const json = parse(text) as Manifest;
    const all = new Map<string, string>();
    for (const field of DEPENDENCY_FIELDS) {
      for (const [name, range] of Object.entries(json[field] ?? {}))
        all.set(`${field}:${name}`, range);
    }
    return all;
  };
  const a = deps(before);
  const b = deps(after);
  const changes: PackageChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const name = key.slice(key.indexOf(":") + 1);
    if (workspaces.has(name) || a.get(key) === b.get(key)) continue;
    changes.push({ name, from: a.get(key), to: b.get(key) });
  }
  return changes;
}

type LockEntry = { version?: string; resolved?: string; link?: boolean };

/** External packages package-lock.json adds, removes or changes (workspace links aside). */
export function lockChanges(
  before: string | null,
  after: string | null
): PackageChange[] {
  const entries = (text: string | null): Map<string, LockEntry> => {
    const json = parse(text) as { packages?: Record<string, LockEntry> };
    const map = new Map<string, LockEntry>();
    for (const [key, entry] of Object.entries(json.packages ?? {})) {
      if (!key.includes("node_modules/") || entry.link) continue;
      map.set(key, entry);
    }
    return map;
  };
  const a = entries(before);
  const b = entries(after);
  const changes: PackageChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(key);
    const y = b.get(key);
    if (x?.version === y?.version && x?.resolved === y?.resolved) continue;
    const name = key.slice(
      key.lastIndexOf("node_modules/") + "node_modules/".length
    );
    changes.push({ name, from: x?.version, to: y?.version });
  }
  return changes;
}

/** Reads scope:check's arguments: slugs (or `none`, `new:<slug>`), then `--approved <path|package:name>…`. */
export function parseScopeArgs(
  args: readonly string[],
  knownSlugs: readonly string[]
): { scope: Scope; problems: string[] } {
  const slugs: string[] = [];
  const approvedPaths: string[] = [];
  const approvedPackages: string[] = [];
  const problems: string[] = [];
  let mode: "slugs" | "approved" = "slugs";
  let sawNone = false;
  for (const arg of args) {
    if (arg === "--approved") {
      mode = "approved";
      continue;
    }
    if (mode === "approved") {
      if (arg.startsWith("package:")) approvedPackages.push(arg.slice(8));
      else approvedPaths.push(arg.replaceAll("\\", "/").replace(/^\.\//, ""));
      continue;
    }
    if (arg === "none") {
      sawNone = true;
      continue;
    }
    const slug = arg.startsWith("new:") ? arg.slice(4) : arg;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      problems.push(`${arg}: not a slug`);
    } else if (!arg.startsWith("new:") && !knownSlugs.includes(slug)) {
      problems.push(`${arg}: no such game (a new one is new:${slug})`);
    } else {
      slugs.push(slug);
    }
  }
  if (!sawNone && slugs.length === 0 && problems.length === 0)
    problems.push("name the games in scope, or none");
  if (sawNone && slugs.length > 0) problems.push("none and games both given");
  return { scope: { slugs, approvedPaths, approvedPackages }, problems };
}
