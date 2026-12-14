// The panel's way to another table (PanelProps.openTable): only the game's own
// tables, to their pages.
import { describe, expect, it, vi } from "vitest";
import { tableOpener, tablePath } from "./open-table";

describe("openTable", () => {
  const ids = ["demo-a-1", "demo-b-1"];

  it("goes to another of the game's tables, on its page", () => {
    const go = vi.fn();
    tableOpener("demo", ids, "demo-a-1", go)("demo-b-1");
    expect(go).toHaveBeenCalledWith("/demo/t/demo-b-1");
  });

  it("does nothing for this table, or one that isn't the game's", () => {
    const go = vi.fn();
    const open = tableOpener("demo", ids, "demo-a-1", go);
    open("demo-a-1");
    open("other-a-1");
    open("../api");
    expect(go).not.toHaveBeenCalled();
  });

  it("writes a table's path", () => {
    expect(tablePath("demo", "demo-a-1")).toBe("/demo/t/demo-a-1");
  });
});
