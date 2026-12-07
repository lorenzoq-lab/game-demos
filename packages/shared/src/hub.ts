// The hub's list: the enabled games that are listed, by order then title.
import type { GameEntry } from "./game";

export function hubGames(
  games: readonly GameEntry[],
  title: (game: GameEntry) => string
): GameEntry[] {
  return games
    .filter((g) => g.meta.listed)
    .sort(
      (a, b) => a.meta.order - b.meta.order || title(a).localeCompare(title(b))
    );
}
