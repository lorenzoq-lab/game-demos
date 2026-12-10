// @vitest-environment jsdom
// rock-paper-scissors's panel: taking a seat through the guest sign-up, the
// queue, lobby challenges, the AI, and a match on screen.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameView, RockPaperScissorsView, SeatView } from "../rules/view";
import { RockPaperScissorsPanel } from "./RockPaperScissorsPanel";
import { randomName } from "./names";

const seat = (
  playerId: string,
  name: string,
  status: SeatView["status"] = "idle"
): SeatView => ({ playerId, name, avatar: "circle", status });

const view = (
  over: Partial<RockPaperScissorsView> = {}
): RockPaperScissorsView => ({
  id: "rock-paper-scissors-lobby-1",
  game: "rock-paper-scissors",
  kind: "lobby",
  seats: [seat("me", "SwiftOtter42"), seat("ada", "Ada"), null, null],
  yourSeat: 0,
  queue: [],
  incoming: [],
  outgoing: null,
  yourGame: null,
  others: [],
  aiAvatar: "square",
  limits: {
    challengeMin: 100,
    challengeMax: 5000,
    challengeStep: 100,
    heartsMin: 3,
    heartsMax: 5,
    heartsDefault: 3,
    wagerMin: 100,
    wagerMax: 1000,
    wagerStep: 100,
  },
  ...over,
});

const inRound = (over: Partial<GameView> = {}): GameView => ({
  no: 1,
  sides: [
    { name: "SwiftOtter42", avatar: "circle", ai: false },
    { name: "Ada", avatar: "triangle", ai: false },
  ],
  yourSide: 0,
  stakes: [500, 500],
  phase: "in_round",
  hearts: [3, 2],
  heartsMax: 3,
  round: {
    number: 2,
    opensAt: 1_000,
    deadline: 11_000,
    locked: [false, true],
    yourPick: null,
  },
  lastRound: null,
  reason: null,
  winner: null,
  yourPayout: null,
  ...over,
});

const t = (key: string, vars?: Readonly<Record<string, string | number>>) =>
  vars ? `${key} ${JSON.stringify(vars)}` : key;

const assets = {
  file: () => null,
  url: () => Promise.reject(new Error("no files in tests")),
  bytes: () => Promise.reject(new Error("no files in tests")),
  problem: null,
};

function renderPanel(
  v: RockPaperScissorsView,
  { now = 5_000, act = vi.fn(async () => {}) } = {}
) {
  render(
    <RockPaperScissorsPanel
      view={v}
      names={{}}
      playerId="me"
      balance={10_000}
      serverNow={() => now}
      act={act}
      error={null}
      t={t}
      assets={assets}
    />
  );
  return act;
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("random guest names", () => {
  it("are always valid table names", () => {
    for (let i = 0; i < 200; i++)
      expect(randomName()).toMatch(/^[A-Za-z0-9_]{3,20}$/);
    expect(randomName(() => 0)).toBe("SwiftOtter00");
  });
});

describe("taking a seat", () => {
  const visitor = view({ yourSeat: -1, seats: [seat("ada", "Ada"), null] });

  it("signs a guest up with a random name and avatar, at the seat they clicked", () => {
    const act = renderPanel(visitor);
    expect(screen.queryByTestId("rock-paper-scissors.signup")).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    expect(
      screen.queryByTestId("rock-paper-scissors.signup.confirm")
    ).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.signup.guest"));
    const name = screen.getByTestId(
      "rock-paper-scissors.signup.name"
    ).textContent!;
    expect(name).toMatch(/^[A-Za-z]+\d\d$/);
    fireEvent.click(
      screen.getByRole("button", { name: "rock-paper-scissors.avatar.square" })
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.signup.confirm"));
    expect(act).toHaveBeenCalledWith({
      type: "sit",
      seat: 1,
      spot: `square:${name}`,
    });
  });

  it("rolls a new name on request", () => {
    renderPanel(visitor);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.signup.guest"));
    const names = new Set<string>();
    for (let i = 0; i < 10; i++) {
      names.add(
        screen.getByTestId("rock-paper-scissors.signup.name").textContent!
      );
      fireEvent.click(screen.getByTestId("rock-paper-scissors.signup.reroll"));
    }
    expect(names.size).toBeGreaterThan(1);
  });

  it("doesn't offer taken seats", () => {
    renderPanel(visitor);
    expect(screen.getByTestId("rock-paper-scissors.seat.0").tagName).not.toBe(
      "BUTTON"
    );
  });
});

describe("quick match", () => {
  const quick = (over: Partial<RockPaperScissorsView> = {}) =>
    view({
      id: "rock-paper-scissors-quick-1",
      kind: "quick",
      queue: [
        { stake: 500, waiting: 1, you: false },
        { stake: 1000, waiting: 0, you: false },
        { stake: 1500, waiting: 0, you: false },
      ],
      ...over,
    });

  it("joins the queue at a stake", () => {
    const act = renderPanel(quick());
    expect(
      screen.getByTestId("rock-paper-scissors.queue.500").textContent
    ).toBe('rock-paper-scissors.queue.join {"stake":500,"waiting":1}');
    fireEvent.click(screen.getByTestId("rock-paper-scissors.queue.1000"));
    expect(act).toHaveBeenCalledWith({ type: "queue", amount: 1000 });
  });

  it("leaves the queue", () => {
    const act = renderPanel(
      quick({
        seats: [seat("me", "SwiftOtter42", "queued")],
        queue: [{ stake: 500, waiting: 1, you: true }],
      })
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.unqueue"));
    expect(act).toHaveBeenCalledWith({ type: "unqueue" });
  });
});

describe("lobby", () => {
  it("opens a player's card on click, then the wager form, then sends the challenge", () => {
    const act = renderPanel(view());
    expect(screen.queryByTestId("rock-paper-scissors.player")).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    const player = screen.getByTestId("rock-paper-scissors.player");
    expect(player.textContent).toContain("Ada");
    expect(screen.queryByTestId("rock-paper-scissors.challenge")).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.player.challenge"));
    fireEvent.change(
      screen.getByTestId("rock-paper-scissors.challenge.stake"),
      { target: { value: "2500" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.challenge.send"));
    expect(act).toHaveBeenCalledWith({
      type: "challenge",
      seat: 1,
      amount: 2500,
      spot: "5",
    });
  });

  it("says why a player can't be challenged", () => {
    renderPanel(
      view({
        seats: [seat("me", "SwiftOtter42"), seat("ada", "Ada", "playing")],
      })
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    expect(
      (
        screen.getByTestId(
          "rock-paper-scissors.player.challenge"
        ) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(
      screen.getByTestId("rock-paper-scissors.player").textContent
    ).toContain("rock-paper-scissors.player.inMatch");
  });

  it("shows a player's card, without challenges, at the quick-match table", () => {
    renderPanel(view({ id: "rock-paper-scissors-quick-1", kind: "quick" }));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    expect(
      screen.getByTestId("rock-paper-scissors.player").textContent
    ).toContain("rock-paper-scissors.player.lobbyOnly");
    expect(
      screen.queryByTestId("rock-paper-scissors.player.challenge")
    ).toBeNull();
  });

  it("prompts the challenged player to accept or decline", () => {
    const challenged = view({
      incoming: [
        { seat: 1, name: "Ada", stake: 300, hearts: 4, expiresAt: 25_000 },
      ],
    });
    const act = renderPanel(challenged);
    const prompt = screen.getByRole("alertdialog");
    expect(prompt.textContent).toContain(
      'rock-paper-scissors.prompt.title {"name":"Ada"}'
    );
    expect(prompt.textContent).toContain('{"stake":300,"hearts":4}');
    expect(prompt.textContent).toContain('{"seconds":20}');
    fireEvent.click(screen.getByTestId("rock-paper-scissors.accept.1"));
    expect(act).toHaveBeenCalledWith({ type: "accept", seat: 1 });
    cleanup();
    renderPanel(challenged, { act });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.decline.1"));
    expect(act).toHaveBeenCalledWith({ type: "decline", seat: 1 });
  });

  it("lets a busy player only decline", () => {
    renderPanel(
      view({
        seats: [seat("me", "SwiftOtter42", "challenging"), seat("ada", "Ada")],
        incoming: [
          { seat: 1, name: "Ada", stake: 300, hearts: 4, expiresAt: 25_000 },
        ],
      })
    );
    expect(
      (screen.getByTestId("rock-paper-scissors.accept.1") as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("withdraws the player's own challenge", () => {
    const act = renderPanel(
      view({
        seats: [seat("me", "SwiftOtter42", "challenging"), seat("ada", "Ada")],
        outgoing: {
          seat: 1,
          name: "Ada",
          stake: 300,
          hearts: 3,
          expiresAt: 25_000,
        },
      })
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.cancel"));
    expect(act).toHaveBeenCalledWith({ type: "cancel" });
  });
});

describe("a match", () => {
  it("shows both sides and hides the seats while it runs", () => {
    renderPanel(
      view({
        seats: [
          seat("me", "SwiftOtter42", "playing"),
          seat("ada", "Ada", "playing"),
        ],
        yourGame: inRound(),
      })
    );
    expect(screen.queryByTestId("rock-paper-scissors.seats")).toBeNull();
    const them = screen.getByTestId("rock-paper-scissors.side.1");
    expect(them.textContent).toContain("Ada");
    expect(them.textContent).toContain(
      "rock-paper-scissors.round.opponentLocked"
    );
    expect(
      screen.getByTestId("rock-paper-scissors.status").textContent
    ).toContain('rock-paper-scissors.round.pick {"seconds":6}');
  });

  it("sends the card a player picks", () => {
    const act = renderPanel(view({ yourGame: inRound() }));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.pick.paper"));
    expect(act).toHaveBeenCalledWith({ type: "pick", spot: "paper" });
  });

  it("shows the result over the table once it's over", () => {
    renderPanel(
      view({
        yourGame: inRound({
          phase: "ended",
          round: null,
          hearts: [1, 0],
          reason: "hearts",
          winner: 0,
          yourPayout: 1000,
          lastRound: {
            round: 5,
            cards: ["rock", "scissors"],
            autoPicked: [false, true],
            loser: 1,
          },
        }),
      })
    );
    expect(screen.getByTestId("rock-paper-scissors.result").textContent).toBe(
      'rock-paper-scissors.result.won {"amount":1000}'
    );
    expect(
      screen.getByTestId("rock-paper-scissors.reveal.1").textContent
    ).toContain("rock-paper-scissors.reveal.auto");
    expect(screen.getByTestId("rock-paper-scissors.seats")).toBeTruthy();
  });
});

describe("against the AI", () => {
  const ai = (over: Partial<RockPaperScissorsView> = {}) =>
    view({
      id: "rock-paper-scissors-ai-1",
      kind: "ai",
      seats: [seat("me", "SwiftOtter42")],
      ...over,
    });

  it("plays for the chosen wager", () => {
    const act = renderPanel(ai());
    fireEvent.change(screen.getByTestId("rock-paper-scissors.wager"), {
      target: { value: "700" },
    });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.play"));
    expect(act).toHaveBeenCalledWith({ type: "play", amount: 700 });
  });

  it("opens the sign-up straight away at its one free seat", () => {
    renderPanel(ai({ yourSeat: -1, seats: [null] }));
    expect(screen.getByTestId("rock-paper-scissors.signup")).toBeTruthy();
  });

  it("names the AI in a match", () => {
    renderPanel(
      ai({
        yourGame: inRound({
          sides: [
            { name: "SwiftOtter42", avatar: "circle", ai: false },
            { name: "", avatar: "square", ai: true },
          ],
          stakes: [400, 0],
        }),
      })
    );
    expect(
      screen.getByTestId("rock-paper-scissors.side.1").textContent
    ).toContain("rock-paper-scissors.ai.name");
  });
});
