// @vitest-environment jsdom
// Sprint Royale's panel, with stand-in files: the welcome screen, then it
// sits down, shows the console and sends a spin with the Total Bet; the
// tutorial plays on a practice table without asking the server.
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

/** Every picture at a stand-in URL; no sounds, so nothing is fetched. */
const assets = {
  file: (key: string) =>
    key.endsWith(".ogg") ? null : `https://media.test/${key}`,
  url: () => Promise.reject(new Error("no streamed files in tests")),
  bytes: () => Promise.reject(new Error("no streamed files in tests")),
  problem: null,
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
  // Nor resize observers: sizes that never change.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  // Nor image loading: every picture has loaded and decodes at once.
  Object.defineProperties(HTMLImageElement.prototype, {
    complete: { configurable: true, get: () => true },
    naturalWidth: { configurable: true, get: () => 1 },
    currentSrc: {
      configurable: true,
      get(this: HTMLImageElement) {
        return this.src;
      },
    },
  });
  HTMLImageElement.prototype.decode = () => Promise.resolve();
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

const panel = () => screen.getByTestId("sprint-royale.panel");

/** Presses Play and waits for the first screen to be ready. */
async function enter() {
  await flush(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "sprint-royale.welcome.playLabel" })
    );
  });
  for (let i = 0; i < 20 && panel().dataset.entry !== "game"; i++)
    await flush(async () => {});
  expect(panel().dataset.entry).toBe("game");
}

async function renderPanel(
  v: SlotsView,
  act = vi.fn(async () => {}),
  balance = 100_000,
  error: string | null = null,
  {
    play = true,
    files = assets,
  }: {
    play?: boolean;
    files?:
      | typeof assets
      | (Omit<typeof assets, "problem"> & { problem: string });
  } = {}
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
      assets={files}
    />
  );
  await flush(async () => {});
  if (play) await enter();
  return { act, ...result };
}

afterEach(cleanup);

describe("SprintRoyalePanel", () => {
  it("takes the free seat by itself, or says the room is full", async () => {
    const { act, unmount } = await renderPanel(
      view({ yourSeat: -1, freeSeat: 2 }),
      undefined,
      undefined,
      null,
      { play: false }
    );
    expect(act).toHaveBeenCalledWith({ type: "sit", seat: 2 });
    expect(screen.getByText("sprint-royale.seat.joining")).toBeTruthy();
    unmount();
    const full = await renderPanel(
      view({ yourSeat: -1, freeSeat: -1 }),
      undefined,
      undefined,
      null,
      { play: false }
    );
    expect(full.act).not.toHaveBeenCalled();
    expect(screen.getByText("sprint-royale.seat.full")).toBeTruthy();
  });

  it("shows a refused sit with its reason, and sits again on a click", async () => {
    const { act } = await renderPanel(
      view({ yourSeat: -1, freeSeat: 2 }),
      undefined,
      undefined,
      "You're seated at another table",
      { play: false }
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
          totalAwarded: 10,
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

  it("opens on the welcome screen, with the game out of reach until Play", async () => {
    await renderPanel(view(), undefined, undefined, null, { play: false });
    expect(panel().dataset.entry).toBe("welcome");
    expect(
      screen.queryByRole("button", { name: "sprint-royale.control.spin" })
    ).toBeNull();
    await enter();
    expect(
      screen.getByRole("button", { name: "sprint-royale.control.spin" })
    ).toBeTruthy();
  });

  it("offers Retry when the game's files can't load", async () => {
    await renderPanel(view(), undefined, undefined, null, {
      play: false,
      files: { ...assets, file: () => null, problem: "offline" },
    });
    await flush(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "sprint-royale.welcome.playLabel" })
      );
    });
    expect(panel().dataset.entry).toBe("error");
    expect(screen.getByRole("alert").textContent).toBe(
      "sprint-royale.welcome.error"
    );
    expect(screen.getByText("sprint-royale.welcome.retry")).toBeTruthy();
  });

  it("stays open once entered, whatever happens to the files later", async () => {
    const { rerender, act } = await renderPanel(view());
    rerender(
      <SprintRoyalePanel
        view={view()}
        names={{}}
        playerId="me"
        balance={100_000}
        serverNow={() => 0}
        act={act}
        error={null}
        t={t}
        assets={{ ...assets, problem: "offline" }}
      />
    );
    await flush(async () => {});
    expect(panel().dataset.entry).toBe("game");
  });

  it("plays the tutorial on a practice table, never asking the server", async () => {
    const { act } = await renderPanel(view(), undefined, 100_000);
    const balance = () =>
      screen.getByText("sprint-royale.console.balance").nextElementSibling
        ?.textContent;
    const before = balance();
    const sent = act.mock.calls.length;
    const launcher = screen.getByRole("button", {
      name: "sprint-royale.tutorial.launcher",
    });
    expect((launcher as HTMLButtonElement).disabled).toBe(false);
    await flush(async () => {
      fireEvent.click(launcher);
    });
    for (let i = 0; i < 10; i++) await flush(async () => {});
    expect(
      screen.getByRole("region", { name: "sprint-royale.tutorial.title" })
    ).toBeTruthy();
    // The practice table's balance, and a Spin that waits for its lesson.
    expect(balance()).not.toBe(before);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "sprint-royale.control.spin",
      }).disabled
    ).toBe(true);
    for (const _lesson of ["interface", "paylines"]) {
      const next = screen.getByRole<HTMLButtonElement>("button", {
        name: "sprint-royale.tutorial.next",
      });
      expect(next.disabled).toBe(false);
      await flush(async () => {
        fireEvent.click(next);
      });
    }
    // Placing a Bet: Next waits for the lesson's bet.
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "sprint-royale.tutorial.next",
      }).disabled
    ).toBe(true);
    const bet = screen.getByLabelText<HTMLInputElement>(
      "sprint-royale.console.totalBet"
    );
    await flush(async () => {
      fireEvent.focus(bet);
      fireEvent.change(bet, { target: { value: "300" } });
      fireEvent.keyDown(bet, { key: "Enter" });
    });
    await flush(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "sprint-royale.tutorial.next" })
      );
    });
    // Spinning: the lesson's spin goes to the practice table.
    const spin = screen.getByRole<HTMLButtonElement>("button", {
      name: "sprint-royale.control.spin",
    });
    expect(spin.disabled).toBe(false);
    await flush(async () => {
      fireEvent.click(spin);
    });
    expect(spin.disabled).toBe(true);
    expect(act.mock.calls.length).toBe(sent);
    await flush(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "sprint-royale.tutorial.exit" })
      );
    });
    for (let i = 0; i < 10; i++) await flush(async () => {});
    expect(
      screen.queryByRole("region", { name: "sprint-royale.tutorial.title" })
    ).toBeNull();
    expect(balance()).toBe(before);
    expect(act.mock.calls.length).toBe(sent);
  });
});
