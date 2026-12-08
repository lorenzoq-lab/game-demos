// Shared helpers for the root scripts: the repository root, local package
// binaries, and running one with the current Node (never through a shell).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** The path of a package's script under the root node_modules; throws if absent. */
export function bin(pkg: string, file: string): string {
  const path = join(root, "node_modules", pkg, file);
  if (!existsSync(path)) {
    throw new Error(`${pkg} is not installed (${path}); run npm install`);
  }
  return path;
}

/** Runs a Node script with arguments from the root; returns its exit code. */
export function runNode(script: string, args: readonly string[]): number {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

export function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

/** A path relative to `from` with forward slashes, as git and the docs write it. */
export const posixPath = (from: string, path: string): string =>
  relative(from, path).replaceAll("\\", "/");
