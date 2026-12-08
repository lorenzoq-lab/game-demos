// @vitest-environment jsdom
// live-roulette's panel with a stand-in for the dealer's stage (jsdom plays
// no video): a spin whose footage fails still pays and shows its result, and
// the result's Enter shortcut leaves keys pressed elsewhere on the page alone.
import {
  act as flush,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { forwardRef, useImperativeHandle } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHIP_VALUES, MAX_STAKE } from "../rules/engine";
import type { RouletteView } from "../rules/view";
import { LiveRoulettePanel } from "./LiveRoulettePanel";

const stage = vi.hoisted(() => ({
  spin: (_result: number): Promise<void> =>
    Promise.reject(new Error("the clip failed")),
  /** Never ends on its own: the result stays until the player bets again. */
  clearTable: (): Promise<void> => new Promise<void>(() => {}),
}));

vi.mock("./stage/dealerLibrary", () => ({
  loadDealerLibrary: () =>
    Promise.resolve({ playingArea: {}, width: 1920, height: 1080 }),
}));
vi.mock("./stage/tablePlacement", () => ({ placeTable: () => ({}) }));
vi.mock("./TableLayer", () => ({ TableLayer: () => null }));
vi.mock("./stage/RouletteStage", () => ({
  RouletteStage: forwardRef(function Stage(_props, ref) {
    useImperativeHandle(ref, () => ({
      openBetting: () => {},
      spin: (result: number) => stage.spin(result),
      clearTable: () => stage.clearTable(),
      closeWheel: () => Promise.resolve(),
    }));
    return null;
  }),
}));

const bets = { red: 25 };
const view = (over: Partial<RouletteView> = {}): RouletteView => ({
  id: "live-roulette-1",
  game: "live-roulette",
  yourSeat: 0,
  freeSeat: 1,
  seats: 6,
  seated: 1,
  bets,
  placed: 1,
  spin: null,
  last: null,
  history: [],
  chipValues: CHIP_VALUES,
  maxStake: MAX_STAKE,
  ...over,
});
const spun = view({
  bets: {},
  placed: 0,
  spin: {
    round: 1,
    bets,
    result: 3,
    staked: 25,
    returned: 50,
    winners: ["red"],
    settleBy: 30_000,
  },
});

const t = (key: string) => key;
const assets = {
  file: () => null,
  art: () => null,
  sound: () => null,
  url: () => Promise.reject(new Error("no files in tests")),
  bytes: () => Promise.reject(new Error("no files in tests")),
  problem: null,
};

/** Sits, spins, and lets the stand-in stage fail the footage. */
async function spinToResult() {
  const act = vi.fn(async () => {});
  const panel = (v: RouletteView) => (
    <LiveRoulettePanel
      view={v}
      names={{}}
      playerId="me"
      balance={1000}
      serverNow={() => 0}
      act={act}
      error={null}
      t={t}
      assets={assets}
    />
  );
  const { rerender } = render(panel(view()));
  await flush(async () => {});
  fireEvent.click(screen.getByTestId("live-roulette.spin"));
  expect(act).toHaveBeenLastCalledWith({ type: "spin" });
  rerender(panel(spun));
  await flush(async () => {});
  return act;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("LiveRoulettePanel with the dealer's stage", () => {
  it("pays and shows a spin whose footage failed", async () => {
    const act = await spinToResult();
    expect(act).toHaveBeenLastCalledWith({ type: "settle" });
    expect(screen.getByTestId("live-roulette.result")).toBeTruthy();
  });

  it("takes Enter on the result only from the panel or the bare page", async () => {
    await spinToResult();
    const outside = document.createElement("input");
    document.body.append(outside);
    const typed = fireEvent.keyDown(outside, { key: "Enter" });
    expect(typed).toBe(true);
    expect(screen.getByTestId("live-roulette.result")).toBeTruthy();
    const link = document.createElement("a");
    link.href = "#";
    document.body.append(link);
    expect(fireEvent.keyDown(link, { key: "Enter" })).toBe(true);
    expect(screen.getByTestId("live-roulette.result")).toBeTruthy();
    await flush(async () => {
      fireEvent.keyDown(document.body, { key: "Enter" });
    });
    expect(screen.queryByTestId("live-roulette.result")).toBeNull();
    outside.remove();
    link.remove();
  });
});
