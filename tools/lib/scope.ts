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
  "catalog/panels.ts",
  "catalog/package.json",
];

/** The paths in NUL-separated git output (`git diff --name-only -z`, `git ls-files -z`), each once, sorted. */
export function nulPaths(...outputs: readonly string[]): string[] {
  const paths = outputs.flatMap((output) => output.split("\0"));
  return [...new Set(paths.filter((path) => path.length > 0))].sort();
}

function approved(path: string, scope: Scope): boolean {
  return scope.approvedPaths.some((entry) =>
    entry.endsWith("/") ? path.startsWith(entry) : path === entry
  );
}

/**
 * How the lockfile's external packages changed: not at all, alongside a
 * package the user approved (to be read: it may carry more than that), or
 * without one.
 */
export type LockState = "clean" | "approved" | "changed";

/** Where a changed path stands against the scope. */
export function classify(path: string, scope: Scope, lock: LockState): Verdict {
  if (approved(path, scope)) return { kind: "approved" };
  for (const slug of scope.slugs) {
    // A game's manifest and compiler options reach beyond it: its scripts run
    // in the root build, and its tsconfig sets how strictly it is checked.
    if (
      path === `games/${slug}/package.json` ||
      path === `games/${slug}/tsconfig.json`
    )
      return {
        kind: "review",
        note: "its scripts, dependencies or compiler options: read the diff",
      };
    if (path.startsWith(`games/${slug}/`)) return { kind: "in-scope" };
  }
  const games = scope.slugs.join(", ");
  if (scope.slugs.length > 0 && CATALOG.includes(path))
    return { kind: "review", note: `only the lines of ${games}` };
  if (path === "package-lock.json") {
    if (lock === "approved")
      return {
        kind: "review",
        note: "external packages changed with an approved one: check each comes from it",
      };
    if (lock === "clean" && scope.slugs.length > 0)
      return {
        kind: "review",
        note: "workspace lines only, no package changed",
      };
  }
  return { kind: "outside" };
}

/** A game's paths that its document describes: its rules, server, tables and figures (tests aside). */
const DESCRIBED =
  /^(?:rules|server)\/(?!.*\.test\.tsx?$)|^(?:meta|figures)\.ts$/;

/** A GAME.md without its generated figures blocks: the prose a person writes. */
export const docProse = (doc: string | null): string | null =>
  doc === null
    ? null
    : doc.replace(
        /<!-- figures:([a-z0-9-]+) -->[\s\S]*?<!-- \/figures:\1 -->/g,
        ""
      );

/**
 * The games in scope whose rules, server, tables or figures changed while
 * the prose of their GAME.md didn't: docs:check holds the figures to the
 * code (and docs:write rewrites them, so a changed figure alone says
 * nothing), but only a reader can tell whether the prose still says what
 * the game does. `prose(path)` gives a document's prose before and after.
 */
export function docNotes(
  paths: readonly string[],
  slugs: readonly string[],
  prose: (path: string) => { before: string | null; after: string | null }
): string[] {
  const notes: string[] = [];
  for (const slug of slugs) {
    const prefix = `games/${slug}/`;
    const own = paths
      .filter((path) => path.startsWith(prefix))
      .map((path) => path.slice(prefix.length));
    const described = own.filter((path) => DESCRIBED.test(path));
    if (described.length === 0) continue;
    const doc = prose(`${prefix}GAME.md`);
    if (doc.before !== doc.after) continue;
    notes.push(
      `${prefix}GAME.md's prose unchanged while ${described.join(", ")} changed: reread its sections against the change`
    );
  }
  return notes;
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

type LockEntry = {
  name?: string;
  version?: string;
  resolved?: string;
  link?: boolean;
};

/** What a package-lock.json installs: each external package's name and name@version, and the workspaces. */
export type LockIndex = {
  names: ReadonlySet<string>;
  installed: ReadonlySet<string>;
  workspaces: ReadonlySet<string>;
};

/** Indexes a package-lock.json (an empty index for none). */
export function lockIndex(text: string | null): LockIndex {
  const json = parse(text) as { packages?: Record<string, LockEntry> };
  const names = new Set<string>();
  const installed = new Set<string>();
  const workspaces = new Set<string>();
  for (const [key, entry] of Object.entries(json.packages ?? {})) {
    const at = key.lastIndexOf("node_modules/");
    if (at < 0) {
      if (key !== "" && entry.name) workspaces.add(entry.name);
      continue;
    }
    const name = key.slice(at + "node_modules/".length);
    if (entry.link) {
      workspaces.add(name);
      continue;
    }
    names.add(name);
    if (entry.version) installed.add(`${name}@${entry.version}`);
  }
  return { names, installed, workspaces };
}

const EXACT = /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/;

/**
 * External packages a package.json adds, removes or changes, counting only
 * what changes the install: an entry the lockfile already resolved at that
 * version before (a new game's react, say) is not a change, nor is removing
 * an entry for a package still installed after. The repository's own
 * packages (`workspaces`, and the lockfiles' links) never count.
 */
export function manifestChanges(
  before: string | null,
  after: string | null,
  locks: { before: LockIndex; after: LockIndex },
  workspaces: ReadonlySet<string> = new Set()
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
  const own = (name: string): boolean =>
    workspaces.has(name) ||
    locks.before.workspaces.has(name) ||
    locks.after.workspaces.has(name);
  const a = deps(before);
  const b = deps(after);
  const changes: PackageChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const name = key.slice(key.indexOf(":") + 1);
    const from = a.get(key);
    const to = b.get(key);
    if (own(name) || from === to) continue;
    if (to === undefined) {
      if (locks.after.names.has(name)) continue;
    } else if (EXACT.test(to)) {
      if (locks.before.installed.has(`${name}@${to}`)) continue;
    }
    // Anything but an exact version (a range, a tag, a URL, a path) lets npm
    // pick what it installs: always a change.
    changes.push({ name, from, to });
  }
  return changes;
}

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

/** What to compare: from `base` (a git ref) to `head` (a ref, or the working tree when null). */
export type Range = { base: string; head: string | null };

/**
 * Reads scope:check's arguments: slugs (or `none`, `new:<slug>`), then
 * `--approved <path|package:name>…`, with `--base <ref>` and `--head <ref>`
 * anywhere (by default, HEAD to the working tree).
 */
export function parseScopeArgs(
  args: readonly string[],
  knownSlugs: readonly string[]
): { scope: Scope; range: Range; problems: string[] } {
  const slugs: string[] = [];
  const approvedPaths: string[] = [];
  const approvedPackages: string[] = [];
  const problems: string[] = [];
  const range: Range = { base: "HEAD", head: null };
  let mode: "slugs" | "approved" = "slugs";
  let sawNone = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (arg === "--base" || arg === "--head") {
      const ref = args[i + 1];
      if (!ref || ref.startsWith("--")) problems.push(`${arg} needs a git ref`);
      else if (arg === "--base") range.base = ref;
      else range.head = ref;
      i += 1;
      continue;
    }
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
  return {
    scope: { slugs, approvedPaths, approvedPackages },
    range,
    problems,
  };
}

/** The scope file's name, at the repository's root (gitignored). */
export const SCOPE_FILE = ".scope.json";

/** One approval in the scope file: what the user approved, in their own words. */
export type ScopeApproval = { what: string; said: string };

/**
 * The scope file as arguments: `games` (slugs, `new:<slug>`, or none when
 * empty) and `approved` (a file, a folder/ or package:<name>, each with the
 * user's words). A record the agent keeps of what the user said, not proof
 * of it: the user reads the printed scope.
 */
export function scopeFileArgs(json: unknown): {
  args: string[];
  approvals: ScopeApproval[];
  problems: string[];
} {
  const problems: string[] = [];
  const file = (json ?? {}) as { games?: unknown; approved?: unknown };
  const games = Array.isArray(file.games) ? file.games : null;
  if (!games || !games.every((g) => typeof g === "string"))
    problems.push(
      `${SCOPE_FILE}: games must be a list of slugs (empty for none)`
    );
  const approvals: ScopeApproval[] = [];
  const approved = file.approved ?? [];
  if (!Array.isArray(approved)) {
    problems.push(`${SCOPE_FILE}: approved must be a list`);
  } else {
    for (const entry of approved as unknown[]) {
      const { what, said } = (entry ?? {}) as {
        what?: unknown;
        said?: unknown;
      };
      if (typeof what !== "string" || what === "")
        problems.push(`${SCOPE_FILE}: an approval without what`);
      else if (typeof said !== "string" || said.trim() === "")
        problems.push(`${SCOPE_FILE}: ${what}: no words of the user's (said)`);
      else approvals.push({ what, said });
    }
  }
  const slugs = (games ?? []) as string[];
  const args = [
    ...(slugs.length > 0 ? slugs : ["none"]),
    ...(approvals.length > 0
      ? ["--approved", ...approvals.map((a) => a.what)]
      : []),
  ];
  return { args, approvals, problems };
}

/** Whether the command line names a scope (games, none or approvals) rather than leaving it to the file. */
export function namesScope(args: readonly string[]): boolean {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (arg === "--base" || arg === "--head") {
      i += 1;
      continue;
    }
    return true;
  }
  return false;
}
