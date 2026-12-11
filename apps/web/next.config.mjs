// Next config for the web app. The app runs inside the game service's process
// (services/game/src/main.ts) but builds on its own. It reads the repository's
// .env files (the service loads the same ones), and compiles the workspace
// packages (TypeScript sources) it imports, found from the workspace folders
// so this file names no game.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const root = fileURLToPath(new URL("../..", import.meta.url));
nextEnv.loadEnvConfig(root, process.env.NODE_ENV !== "production");

/**
 * The names of the workspace packages under packages/, games/, services/ (the
 * game API, which the web app runs itself on a Next-only host: app/api) and
 * catalog.
 */
function workspacePackages() {
  const dirs = [join(root, "catalog")];
  for (const group of ["packages", "games", "services"]) {
    for (const entry of readdirSync(join(root, group), {
      withFileTypes: true,
    })) {
      if (entry.isDirectory()) dirs.push(join(root, group, entry.name));
    }
  }
  return dirs
    .map((dir) => join(dir, "package.json"))
    .filter((file) => existsSync(file))
    .map((file) => JSON.parse(readFileSync(file, "utf8")).name);
}

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  transpilePackages: workspacePackages(),
  // the game API's server packages, loaded from node_modules, not bundled
  serverExternalPackages: ["fastify", "awilix"],
  turbopack: { root },
  outputFileTracingRoot: root,
};

export default config;
