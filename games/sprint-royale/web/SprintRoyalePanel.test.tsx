// @vitest-environment jsdom
// Sprint Royale's panel without files (none in tests): it sits down, shows
// the console, and sends a spin with the Total Bet.
import {
  act as flush,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { OPENING_REELS, RULES } from "../rules/config";
import type { SlotsView } from "../rules/view";
import { SprintRoyalePanel } from "./SprintRoyalePanel";

const view = (over: Partial<SlotsView> = {}): SlotsView => ({
  id: "sprint-royale-1",
  game: "sprint-royale",
  yourSeat: 0,
  freeSeat: 1,
  seats: 6,
  seated: 1,
  reels: OPENING_REELS,
  spin: null,
  last: null,
  freeSpins: null,
  bonus: null,
  bonusQueue: 0,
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
  problem: "no files in tests",
};

beforeAll(() => {
  // jsdom has no media queries.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  // Nor the Web Animations API: animations that never finish.
  Element.prototype.animate ??= function () {
    return {
      id: "",
      onfinish: null,
      oncancel: null,
      cancel() {},
      finish() {},
      pause() {},
      play() {},
    } as unknown as Animation;
  };
});

async function renderPanel(
  v: SlotsView,
  act = vi.fn(async () => {}),
  balance = 100_000,
  error: string | null = null
) {
  const result = render(
    <SprintRoyalePanel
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
  await flush(async () => {});
  return { act, ...result };
}

afterEach(cleanup);

describe("SprintRoyalePanel", () => {
  it("takes the free seat by itself, or says the room is full", async () => {
    const { act, unmount } = await renderPanel(
      view({ yourSeat: -1, freeSeat: 2 })
    );
    expect(act).toHaveBeenCalledWith({ type: "sit", seat: 2 });
    expect(screen.getByText("sprint-royale.seat.joining")).toBeTruthy();
    unmount();
    const full = await renderPanel(view({ yourSeat: -1, freeSeat: -1 }));
    expect(full.act).not.toHaveBeenCalled();
    expect(screen.getByText("sprint-royale.seat.full")).toBeTruthy();
  });

  it("shows a refused sit with its reason, and sits again on a click", async () => {
    const { act } = await renderPanel(
      view({ yourSeat: -1, freeSeat: 2 }),
      undefined,
      undefined,
      "You're seated at another table"
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "You're seated at another table"
    );
    expect(screen.queryByText("sprint-royale.seat.joining")).toBeNull();
    expect(act).toHaveBeenCalledTimes(1);
    await flush(async () => {
      fireEvent.click(screen.getByText("sprint-royale.seat.take"));
    });
    expect(act).toHaveBeenCalledTimes(2);
    expect(act).toHaveBeenLastCalledWith({ type: "sit", seat: 2 });
  });

  it("shows a refusal to a seated player", async () => {
    await renderPanel(view(), undefined, undefined, "Not enough chips");
    expect(screen.getByRole("alert").textContent).toBe("Not enough chips");
  });

  it("shows the console with the balance and the initial bet", async () => {
    await renderPanel(view());
    expect(screen.getByText("sprint-royale.console.balance")).toBeTruthy();
    const bet = screen.getByLabelText<HTMLInputElement>(
      "sprint-royale.console.totalBet"
    );
    expect(bet.value).toBe(RULES.initialBet.toLocaleString("en-US"));
  });

  it("sends a spin with the Total Bet", async () => {
    const { act } = await renderPanel(view());
    await flush(async () => {
      fireEvent.click(screen.getByLabelText("sprint-royale.control.spin"));
    });
    expect(act).toHaveBeenCalledWith({
      type: "spin",
      amount: RULES.initialBet,
    });
  });

  it("shows Free Spins in progress and locks the controls", async () => {
    await renderPanel(
      view({
        freeSpins: {
          id: 7,
          phase: "active",
          remaining: 6,
          played: 4,
          bet: 500,
          totalWin: 1_250,
        },
      })
    );
    expect(screen.getByLabelText("sprint-royale.free.region")).toBeTruthy();
    expect(
      document.querySelector("[data-free-spins-remaining]")?.textContent
    ).toBe("6");
    expect(document.querySelector("[data-free-spins-total]")?.textContent).toBe(
      "1,250"
    );
    expect(
      screen.getByLabelText<HTMLButtonElement>("sprint-royale.control.spin")
        .disabled
    ).toBe(true);
  });

  it("shows the Sprint Finish board and sends a pick, then Continue", async () => {
    const bonus = {
      id: 9,
      bet: 200,
      phase: "selecting" as const,
      selections: [],
      totalWin: 0,
    };
    const { act, rerender } = await renderPanel(view({ bonus }));
    const flags = screen.getAllByLabelText(/sprint-royale\.bonus\.flagCovered/);
    expect(flags).toHaveLength(5);
    await flush(async () => {
      fireEvent.click(flags[2]!);
    });
    expect(act).toHaveBeenCalledWith({ type: "pick", spot: "2" });
    const done = {
      ...bonus,
      phase: "completed" as const,
      selections: [0, 2, 4].map((index) => ({
        index,
        multiplier: 2,
        amount: 133,
      })),
      totalWin: 399,
    };
    rerender(
      <SprintRoyalePanel
        view={view({ bonus: done })}
        names={{}}
        playerId="me"
        balance={100_000}
        serverNow={() => 0}
        act={act}
        error={null}
        t={t}
        assets={assets}
      />
    );
    await flush(async () => {});
    expect(document.querySelector("[data-bonus-total]")?.textContent).toBe(
      "399"
    );
    await flush(async () => {
      fireEvent.click(screen.getByText("sprint-royale.bonus.continue"));
    });
    expect(act).toHaveBeenLastCalledWith({ type: "continue" });
  });

  it("steps the bet up and down within the limits", async () => {
    await renderPanel(view());
    const bet = screen.getByLabelText<HTMLInputElement>(
      "sprint-royale.console.totalBet"
    );
    const down = screen.getByLabelText<HTMLButtonElement>(
      "sprint-royale.control.betDown"
    );
    fireEvent.click(screen.getByLabelText("sprint-royale.control.betUp"));
    expect(bet.value).not.toBe(RULES.initialBet.toLocaleString("en-US"));
    for (let i = 0; i < 20 && !down.disabled; i++) fireEvent.click(down);
    expect(bet.value).toBe(RULES.minimumBet.toLocaleString("en-US"));
    expect(down.disabled).toBe(true);
  });
});
