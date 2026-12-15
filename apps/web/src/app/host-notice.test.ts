// When the notice of a host with several instances shows: only on a
// browser's first visit.
import { describe, expect, it } from "vitest";
import { firstVisit, NOTICE_SEEN } from "./host-notice";

function memory(): Pick<Storage, "getItem" | "setItem"> {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

describe("the host notice's first visit", () => {
  it("shows on a browser's first visit, and remembers it", () => {
    const storage = memory();
    expect(firstVisit(storage)).toBe(true);
    expect(storage.getItem(NOTICE_SEEN)).toBe("1");
  });

  it("doesn't show again in the same browser", () => {
    const storage = memory();
    firstVisit(storage);
    expect(firstVisit(storage)).toBe(false);
  });
});
