// @vitest-environment jsdom
// hello's panel: what it shows and the actions its buttons send.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HelloView } from "../rules/view";
import { HelloPanel } from "./HelloPanel";

const view = (over: Partial<HelloView> = {}): HelloView => ({
  id: "hello-1",
  game: "hello",
  round: 3,
  seats: ["me", null, "other", null],
  phase: "betting",
  bets: { other: { spot: "low", amount: 10 } },
  closesAt: null,
  resultUntil: null,
  lastRoll: null,
  lastPayouts: {},
  yourSeat: 0,
  minBet: 10,
  maxBet: 500,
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

function renderPanel(v: HelloView, act = vi.fn(async () => {})) {
  render(
    <HelloPanel
      view={v}
      names={{ other: "Ada" }}
      playerId="me"
      balance={1000}
      serverNow={() => 0}
      act={act}
      error={null}
      t={t}
      assets={assets}
    />
  );
  return act;
}

afterEach(cleanup);

describe("HelloPanel", () => {
  it("shows the seats, names and bets", () => {
    renderPanel(view());
    expect(screen.getByTestId("hello.seat.0").textContent).toContain(
      "hello.seat.you"
    );
    expect(screen.getByTestId("hello.seat.2").textContent).toContain("Ada");
    expect(screen.getByTestId("hello.seat.2").textContent).toContain(
      "hello.bet.placed"
    );
  });

  it("bets the chosen amount on a spot", () => {
    const act = renderPanel(view());
    fireEvent.click(screen.getByRole("button", { name: "100" }));
    fireEvent.click(screen.getByTestId("hello.bet.high"));
    expect(act).toHaveBeenCalledWith({
      type: "bet",
      spot: "high",
      amount: 100,
    });
  });

  it("offers seats to a player who isn't seated", () => {
    const act = renderPanel(
      view({ seats: [null, null, "other", null], yourSeat: -1 })
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "hello.seat.sit" })[1]!
    );
    expect(act).toHaveBeenCalledWith({ type: "sit", seat: 1 });
  });

  it("shows the roll and the player's winnings", () => {
    renderPanel(
      view({ phase: "result", lastRoll: 6, lastPayouts: { me: 40 } })
    );
    expect(screen.getByTestId("hello.status").textContent).toContain(
      'hello.phase.result {"roll":6}'
    );
    expect(screen.getByTestId("hello.status").textContent).toContain(
      'hello.result.won {"amount":40}'
    );
  });
});
