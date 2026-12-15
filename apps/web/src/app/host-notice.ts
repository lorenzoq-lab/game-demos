// When the notice of a host with several instances shows (HostNotice.tsx):
// once per browser, on the first visit, for SHOWN_MS.

/** Where this browser remembers that it has shown the notice. */
export const NOTICE_SEEN = "site.host-notice.seen";

/** How long the notice stays up, in ms. */
export const SHOWN_MS = 15_000;

/**
 * Whether this is the browser's first visit, so the notice shows; it is
 * remembered at once, so it shows only this time.
 */
export function firstVisit(
  storage: Pick<Storage, "getItem" | "setItem">
): boolean {
  if (storage.getItem(NOTICE_SEEN) !== null) return false;
  storage.setItem(NOTICE_SEEN, "1");
  return true;
}
