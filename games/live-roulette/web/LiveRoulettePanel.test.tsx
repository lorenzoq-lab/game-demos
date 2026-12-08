// @vitest-environment jsdom
// live-roulette's panel without the dealer's video (no files in tests): the
// seat, the board, and the actions its controls send.
import {
  act as flush,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHIP_VALUES, MAX_STAKE } from "../rules/engine";
import type { RouletteView } from "../rules/view";
import { LiveRoulettePanel } from "./LiveRoulettePanel";

const view = (over: Partial<RouletteView> = {}): RouletteView => ({
  id: "live-roulette-1",
  game: "live-roulette",
  yourSeat: 0,
  freeSeat: 1,
  seats: 6,
  seated: 1,
  bets: {},
  placed: 0,
  spin: null,
  last: null,
  history: [],
  chipValues: CHIP_VALUES,
  maxStake: MAX_STAKE,
  ...over,
});

const t = (key: string, vars?: Readonly<Record<string, string | number>>) =>
  vars ? `${key} ${JSON.stringify(vars)}` : key;

const assets = {
  file: () => null,
  art: () => null,
  sound: () => null,
  url: () => Promise.reject(new Error("no files in tests")),
  bytes: () => Promise.reject(new Error("no files in tests")),
  problem: null,
};

async function renderPanel(
  v: RouletteView,
  act = vi.fn(async () => {}),
  balance = 1000,
  error: string | null = null
) {
  const result = render(
    <LiveRoulettePanel
      view={v}
      names={{}}
      playerId="me"
      balance={balance}
      serverNow={() => 0}
      act={act}
      error={error}
      t={t}
      assets={assets}
    />
  );
  // Let the dealer manifest's read fail, as it does without files.
  await flush(async () => {});
  return { act, ...result };
}

const spot = (id: string): Element => {
  const el = document.querySelector(`[data-spot="${id}"]`);
  if (!el) throw new Error(`no spot ${id}`);
  return el;
};

afterEach(cleanup);

describe("LiveRoulettePanel", () => {
  it("offers the first free seat, or says the table is full", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { act } = await renderPanel(view({ yourSeat: -1, freeSeat: 2 }));
    fireEvent.click(screen.getByTestId("live-roulette.sit"));
    expect(act).toHaveBeenCalledWith({ type: "sit", seat: 2 });
    cleanup();
    await renderPanel(view({ yourSeat: -1, freeSeat: -1 }));
    expect(screen.queryByTestId("live-roulette.sit")).toBeNull();
    expect(screen.getByText("live-roulette.seat.full")).toBeTruthy();
  });

  it("shows why a seat was refused, and offers it again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { act } = await renderPanel(
      view({ yourSeat: -1, freeSeat: 2 }),
      undefined,
      undefined,
      "You're seated at another table"
    );
    expect(screen.getByTestId("live-roulette.error").textContent).toBe(
      "You're seated at another table"
    );
    fireEvent.click(screen.getByTestId("live-roulette.sit"));
    expect(act).toHaveBeenCalledWith({ type: "sit", seat: 2 });
  });

  it("puts the chosen chip on a spot and takes it back with a right-click", async () => {
    const { act } = await renderPanel(view());
    fireEvent.click(screen.getByTestId("live-roulette.chip.100"));
    fireEvent.click(spot("split-17-20"));
    expect(act).toHaveBeenLastCalledWith({
      type: "bet",
      spot: "split-17-20",
      amount: 100,
    });
    cleanup();
    const again = await renderPanel(view({ bets: { red: 25 }, placed: 1 }));
    fireEvent.contextMenu(spot("red"));
    expect(again.act).toHaveBeenLastCalledWith({ type: "unbet", spot: "red" });
  });

  it("won't send a chip the balance can't cover", async () => {
    const { act } = await renderPanel(view(), undefined, 10);
    fireEvent.click(spot("red"));
    expect(act).not.toHaveBeenCalled();
    expect(screen.getAllByText(/live-roulette.notice.funds/).length).toBe(1);
  });

  it("spins only with chips down, and shows their total", async () => {
    await renderPanel(view());
    expect(
      (screen.getByTestId("live-roulette.spin") as HTMLButtonElement).disabled
    ).toBe(true);
    cleanup();
    const { act } = await renderPanel(
      view({ bets: { red: 25, "straight-7": 5 }, placed: 2 })
    );
    expect(screen.getByTestId("live-roulette.total").textContent).toBe("30");
    fireEvent.click(screen.getByTestId("live-roulette.spin"));
    expect(act).toHaveBeenLastCalledWith({ type: "spin" });
  });

  it("pays a spin it didn't start (a reload mid-spin) at once", async () => {
    const { act } = await renderPanel(
      view({
        spin: {
          round: 4,
          bets: { red: 5 },
          result: 1,
          staked: 5,
          returned: 10,
          winners: ["red"],
          settleBy: 30_000,
        },
      })
    );
    expect(act).toHaveBeenCalledWith({ type: "settle" });
  });

  it("shows recent results, newest first", async () => {
    await renderPanel(view({ history: [17, 0, 32] }));
    const items = screen.getByTestId("live-roulette.history").textContent;
    expect(items).toBe("17032");
  });
});
