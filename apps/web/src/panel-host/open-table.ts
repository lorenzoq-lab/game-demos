// PanelProps.openTable for this site: a table's page is /<slug>/t/<tableId>,
// in that table's own skin (a ?skin= preview stays behind on the page it was
// given to). Only the game's own tables open; this one, or an id that isn't
// the game's, does nothing.

/** The page of one of a game's tables. */
export const tablePath = (slug: string, tableId: string): string =>
  `/${slug}/t/${encodeURIComponent(tableId)}`;

export function tableOpener(
  slug: string,
  tableIds: readonly string[],
  current: string,
  go: (path: string) => void
): (tableId: string) => void {
  return (tableId) => {
    if (tableId === current || !tableIds.includes(tableId)) return;
    go(tablePath(slug, tableId));
  };
}
