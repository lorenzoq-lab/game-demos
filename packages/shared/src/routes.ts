// Checks on the web app's route folders (server side only: reads the disk).
// Each enabled game needs its two pages, and no game may have a page where the
// framework keeps paths (api, ws, _*): Next would take those requests.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const GAME_PAGES: readonly string[] = [
  "page.tsx",
  "t/[tableId]/page.tsx",
];

/** Problems with `<appDir>/<slug>/` for each slug. */
export function routeProblems(
  appDir: string,
  slugs: readonly string[]
): string[] {
  const problems: string[] = [];
  for (const slug of slugs) {
    const dir = join(appDir, slug);
    for (const page of GAME_PAGES) {
      if (!existsSync(join(dir, page)))
        problems.push(`${slug}: no route file ${slug}/${page}`);
    }
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir)) {
      if (entry === "api" || entry === "ws" || entry.startsWith("_")) {
        problems.push(`${slug}: ${slug}/${entry} is a reserved path`);
      }
    }
  }
  return problems;
}
