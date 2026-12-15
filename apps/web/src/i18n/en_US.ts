// The site's wording in English (tech-core: en_US.ts, through t()). Games keep
// their own wording in their packages.
export const en_US: Readonly<Record<string, string>> = {
  "site.name": "Game demos",
  "site.hub.title": "Game demos",
  "site.hub.intro":
    "Browser game prototypes. Play chips only: nothing here is real money.",
  "site.hub.empty": "No games are enabled here.",
  "site.hub.single": "Single player",
  "site.hub.multi": "Shared table",
  "site.hub.play": "Play",
  "site.hostNotice.vercel":
    "Due to Vercel backend issues, games may restart, kick you out or crash. This doesn't happen on localhost.",
  "site.hostNotice.close": "Close this notice",
  "site.host.back": "All games",
  "site.host.joining": "Finding a table…",
  "site.host.full": "Every table is full. Try again in a moment.",
  "site.host.loading": "Loading the table…",
  "site.host.gone": "This table is not running.",
  "site.host.offline": "Can't reach the server. Retrying…",
  "site.host.media":
    "Some of this table's pictures and sounds could not be loaded.",
  "site.error.title": "Something went wrong",
  "site.error.body":
    "The page hit an error. Try again, or go back to the games.",
  "site.error.retry": "Try again",
  "site.notFound.title": "Page not found",
  "site.notFound.body": "There is no page here.",
};
