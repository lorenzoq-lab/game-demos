// Path rules shared by the service, the web app and the checks: what a game's
// slug may be, which top-level paths are reserved, and how table ids are named.

/** Top-level paths no game may take: shared routes (and `_*`, below). */
export const RESERVED_SLUGS: readonly string[] = ["api", "world", "media"];

/** Paths under `/<slug>/` that belong to the framework, never to a game's pages. */
export const RESERVED_GAME_PATHS: readonly string[] = ["api", "ws", "_"];

const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Why `slug` can't be a game's slug, or null when it can. */
export function slugProblem(slug: string): string | null {
  if (slug.startsWith("_"))
    return `${slug}: slugs starting with _ are reserved`;
  if (RESERVED_SLUGS.includes(slug)) return `${slug}: reserved path`;
  if (!SLUG.test(slug)) return `${slug}: slugs are lowercase-kebab`;
  return null;
}

/** Why `tableId` can't be a table of the game `slug`, or null when it can. */
export function tableIdProblem(slug: string, tableId: string): string | null {
  if (!tableId.startsWith(`${slug}-`)) {
    return `${tableId}: table ids start with their game's slug (${slug}-)`;
  }
  if (!SLUG.test(tableId)) return `${tableId}: table ids are lowercase-kebab`;
  return null;
}
