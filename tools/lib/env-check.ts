// The decisions behind npm run env:check (tools/env-check.ts), kept pure so
// they are tested: whether this Node is new enough, whether node_modules is
// the install of package-lock.json, whether the git hooks are on, and whether
// tech-core is beside the checkout. Built-in modules only: env-check runs
// before and without npm ci.

/** One finding: a problem fails the check, a warning only says so. */
export interface Finding {
  level: "problem" | "warning";
  message: string;
}

/** The lowest major version `engines.node` allows (">=24" → 24), or null. */
export function requiredMajor(engines: string | undefined): number | null {
  const match = /^\s*>=\s*(\d+)/.exec(engines ?? "");
  return match ? Number(match[1]) : null;
}

/** This Node against the root package.json's `engines.node`. */
export function nodeFinding(
  version: string,
  engines: string | undefined
): Finding | null {
  const need = requiredMajor(engines);
  const major = Number(/^v?(\d+)/.exec(version)?.[1] ?? 0);
  if (need === null || major >= need) return null;
  return {
    level: "problem",
    message: `Node ${version} is older than ${need}: install Node ${need} or later (dev-setup skill, step 2)`,
  };
}

interface LockEntry {
  version?: string;
  resolved?: string;
  link?: boolean;
  optional?: boolean;
}
type LockPackages = Readonly<Record<string, LockEntry>>;

/**
 * Whether node_modules is the install of the lockfile: npm writes what it
 * installed to node_modules/.package-lock.json. Every entry the lockfile
 * needs is there at the same version or link; only optional ones (other
 * platforms' builds) may be missing; nothing is installed that the lockfile
 * doesn't list. `installed` is null when there is no install record.
 */
export function installFinding(
  lock: LockPackages,
  installed: LockPackages | null
): Finding | null {
  const fix = "run npm install";
  if (installed === null)
    return {
      level: "problem",
      message: `the packages aren't installed: ${fix}`,
    };
  const differ: string[] = [];
  for (const [key, want] of Object.entries(lock)) {
    if (key === "") continue;
    const have = installed[key];
    if (!have) {
      if (!want.optional) differ.push(key);
    } else if (
      have.version !== want.version ||
      (want.link === true && have.resolved !== want.resolved)
    ) {
      differ.push(key);
    }
  }
  for (const key of Object.keys(installed))
    if (!(key in lock)) differ.push(key);
  if (differ.length === 0) return null;
  const names = differ
    .slice(0, 3)
    .map((key) => key.replace(/^.*node_modules\//, ""));
  const more = differ.length > 3 ? ` and ${differ.length - 3} more` : "";
  return {
    level: "problem",
    message: `the installed packages don't match package-lock.json (${names.join(", ")}${more}): ${fix}`,
  };
}

/** The git hooks are on when git runs husky's (`core.hooksPath` .husky/_). */
export function hooksFinding(hooksPath: string | null): Finding | null {
  if (hooksPath?.trim().replace(/\/$/, "") === ".husky/_") return null;
  return {
    level: "problem",
    message:
      "the git hooks aren't on, so commits skip npm run check: run npm install",
  };
}

/** tech-core is recommended, not required (dev-setup skill, step 3). */
export function techCoreFinding(present: boolean): Finding | null {
  return present
    ? null
    : {
        level: "warning",
        message:
          "tech-core isn't beside this checkout: git clone https://bitbucket.org/sovrun/tech-core.git ../tech-core (dev-setup skill, step 3)",
      };
}
