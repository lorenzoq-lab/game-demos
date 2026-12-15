// @vitest-environment jsdom
// Bato Bato Pick's panel (rock-paper-scissors): taking a seat through the
// guest sign-up, the queue and the AI through the bet bar, lobby challenges,
// a match in the arena, and the history and payouts boards. Without files
// (as here) it draws text where the art would be.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ART } from "../assets/files";
import type { GameView, RockPaperScissorsView, SeatView } from "../rules/view";
import { RockPaperScissorsPanel } from "./RockPaperScissorsPanel";
import { randomName } from "./names";
import { playCue } from "./sound";

// The sounds are the browser's: here, only which cue the panel asks for.
vi.mock("./sound", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./sound")>()),
  playCue: vi.fn(),
}));

const seat = (
  playerId: string,
  name: string,
  status: SeatView["status"] = "idle",
  stake: number | null = null
): SeatView => ({
  playerId,
  name,
  avatar: "circle",
  ai: false,
  status,
  stake,
});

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
  history: [],
  reason: null,
  winner: null,
  yourPayout: null,
  ...over,
});

const t = (key: string, vars?: Readonly<Record<string, string | number>>) =>
  vars ? `${key} ${JSON.stringify(vars)}` : key;

const assets = {
  file: vi.fn((_key: string): string | null => null),
  url: () => Promise.reject(new Error("no files in tests")),
  bytes: () => Promise.reject(new Error("no files in tests")),
  problem: null,
};

function renderPanel(
  v: RockPaperScissorsView,
  {
    now = 5_000,
    act = vi.fn(async () => {}),
    balance = 10_000,
    stayOnRoster = false,
    openTable = undefined as ((tableId: string) => void) | undefined,
  } = {}
) {
  render(
    <RockPaperScissorsPanel
      view={v}
      names={{}}
      playerId="me"
      balance={balance}
      serverNow={() => now}
      act={act}
      error={null}
      t={t}
      assets={assets}
      openTable={openTable}
    />
  );
  // A visitor starts on Roster Select: lock in the open table to go on.
  if (!stayOnRoster && screen.queryByTestId("rock-paper-scissors.roster"))
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
  return act;
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.mocked(playCue).mockClear();
  assets.file.mockClear();
});

describe("sound", () => {
  const cues = () => vi.mocked(playCue).mock.calls.map(([cue]) => cue);

  it("toks for a button, thumps for Lock Selection, swishes for a card", () => {
    renderPanel(view({ yourSeat: -1 }), { stayOnRoster: true });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.sort"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    expect(cues()).toEqual(["click", "heavy"]);
    cleanup();
    vi.mocked(playCue).mockClear();
    renderPanel(view({ yourGame: inRound() }));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.pick.rock"));
    expect(cues()).toContain("card");
  });

  it("plays a revealed round, then the match's end", () => {
    const props = {
      names: {},
      playerId: "me",
      balance: 10_000,
      serverNow: () => 5_000,
      act: vi.fn(async () => {}),
      error: null,
      t,
      assets,
    };
    const reveal = {
      round: 1,
      cards: ["rock", "scissors"] as ["rock", "scissors"],
      autoPicked: [false, false] as [boolean, boolean],
      loser: 1,
    };
    const { rerender } = render(
      <RockPaperScissorsPanel {...props} view={view({ yourGame: inRound() })} />
    );
    rerender(
      <RockPaperScissorsPanel
        {...props}
        view={view({
          yourGame: inRound({
            lastRound: reveal,
            round: { ...inRound().round!, number: 2, opensAt: 7_000 },
          }),
        })}
      />
    );
    expect(cues()).toContain("roundWon");
    rerender(
      <RockPaperScissorsPanel
        {...props}
        view={view({
          yourGame: inRound({
            phase: "ended",
            round: null,
            lastRound: { ...reveal, round: 2 },
            winner: 0,
            yourPayout: 1_000,
          }),
        })}
      />
    );
    expect(cues().at(-1)).toBe("matchWon");
  });

  it("stays quiet once turned off in its settings", () => {
    renderPanel(view());
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    const toggle = screen.getByTestId("rock-paper-scissors.settings.sound");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    vi.mocked(playCue).mockClear();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    expect(cues()).toEqual([]);
    // on again (the choice holds for the page): it toks to say so
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings.sound"));
    expect(cues()).toEqual(["click"]);
  });

  it("goes silent with the mute button beside the settings, and back", () => {
    renderPanel(view());
    const mute = screen.getByTestId("rock-paper-scissors.mute");
    expect(mute.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(mute);
    expect(mute.getAttribute("aria-pressed")).toBe("true");
    vi.mocked(playCue).mockClear();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    expect(cues()).toEqual([]);
    fireEvent.click(mute);
    expect(mute.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    expect(cues().at(-1)).toBe("click");
  });

  it("sets the music's volume on a bar in its settings", () => {
    renderPanel(view());
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    const bar = screen.getByTestId<HTMLInputElement>(
      "rock-paper-scissors.settings.music"
    );
    expect(bar.value).toBe("50");
    fireEvent.change(bar, { target: { value: "20" } });
    expect(bar.value).toBe("20");
  });
});

describe("random guest names", () => {
  it("are always valid table names", () => {
    for (let i = 0; i < 200; i++)
      expect(randomName()).toMatch(/^[A-Za-z0-9_]{3,20}$/);
    expect(randomName(() => 0)).toBe("SwiftOtter00");
  });
});

describe("roster select", () => {
  const visitor = view({ yourSeat: -1, seats: [seat("ada", "Ada"), null] });
  const onRoster = () => renderPanel(visitor, { stayOnRoster: true });

  it("comes first for a visitor, not for someone already seated", () => {
    onRoster();
    expect(screen.getByTestId("rock-paper-scissors.roster")).toBeTruthy();
    expect(screen.queryByTestId("rock-paper-scissors.seatPage")).toBeNull();
    cleanup();
    renderPanel(view(), { stayOnRoster: true });
    expect(screen.queryByTestId("rock-paper-scissors.roster")).toBeNull();
  });

  it("shows four tables, only this one open where the host can't move players", () => {
    onRoster();
    for (const id of ["forest", "water", "hex", "visayan", "pantheon"])
      expect(
        screen.getByTestId(`rock-paper-scissors.roster.${id}`)
      ).toBeTruthy();
    const forest = screen.getByTestId("rock-paper-scissors.roster.forest");
    expect(forest.getAttribute("aria-pressed")).toBe("true");
    expect(forest.textContent).toContain(
      "rock-paper-scissors.roster.creature.tikbalang > rock-paper-scissors.roster.creature.aswang > rock-paper-scissors.roster.creature.manananggal > rock-paper-scissors.roster.creature.tikbalang"
    );
    expect(
      screen.queryByTestId("rock-paper-scissors.roster.forest.soon")
    ).toBeNull();
    for (const id of ["water", "hex", "visayan"]) {
      expect(
        (
          screen.getByTestId(
            `rock-paper-scissors.roster.${id}`
          ) as HTMLButtonElement
        ).disabled
      ).toBe(true);
      expect(
        screen.getByTestId(`rock-paper-scissors.roster.${id}.soon`)
      ).toBeTruthy();
    }
  });

  it("draws each creature by its own portrait, which no skin swaps", () => {
    onRoster();
    const asked = assets.file.mock.calls.map(([key]) => key);
    for (const name of [
      "rosterTikbalang",
      "rosterManananggal",
      "rosterAswang",
      "rosterBakunawa",
      "rosterSirena",
      "rosterSiyokoy",
    ] as const)
      expect(asked).toContain(ART[name]);
    for (const fighter of [
      "fighterTikbalang",
      "fighterManananggal",
      "fighterAswang",
    ] as const)
      expect(asked).not.toContain(ART[fighter]);
  });

  it("sorts by stakes and filters to the open tables", () => {
    onRoster();
    const order = () =>
      [...document.querySelectorAll("button[data-testid]")]
        .map((b) => b.getAttribute("data-testid"))
        .filter((id) =>
          /roster\.(forest|water|hex|visayan|pantheon)$/.test(id ?? "")
        );
    expect(order()[0]).toBe("rock-paper-scissors.roster.forest");
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.sort"));
    expect(order()[0]).toBe("rock-paper-scissors.roster.pantheon");
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.filter"));
    expect(order()).toEqual(["rock-paper-scissors.roster.forest"]);
  });

  it("opens Deep Waters' table when it's locked in, and goes straight on there", () => {
    const openTable = vi.fn();
    renderPanel(visitor, { stayOnRoster: true, openTable });
    const water = screen.getByTestId("rock-paper-scissors.roster.water");
    expect((water as HTMLButtonElement).disabled).toBe(false);
    expect(
      screen.queryByTestId("rock-paper-scissors.roster.water.soon")
    ).toBeNull();
    // every roster has its tables now: none is coming soon
    expect(document.querySelector("[data-testid$='.soon']")).toBeNull();
    fireEvent.click(water);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    // the twin of this lobby, in the sea
    expect(openTable).toHaveBeenCalledWith("rock-paper-scissors-lobby-water-1");
    expect(screen.getByTestId("rock-paper-scissors.roster")).toBeTruthy();
    cleanup();
    // there, the seat page at once, and Deep Waters selected back on the roster
    renderPanel(
      { ...visitor, id: "rock-paper-scissors-lobby-water-1" },
      { stayOnRoster: true, openTable }
    );
    expect(screen.queryByTestId("rock-paper-scissors.roster")).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.back"));
    expect(
      screen
        .getByTestId("rock-paper-scissors.roster.water")
        .getAttribute("aria-pressed")
    ).toBe("true");
    // and only once: a reload there starts on the roster again
    cleanup();
    renderPanel(
      { ...visitor, id: "rock-paper-scissors-lobby-water-1" },
      { stayOnRoster: true, openTable }
    );
    expect(screen.getByTestId("rock-paper-scissors.roster")).toBeTruthy();
  });

  it("shows the selected roster's background, and the table's once entered", () => {
    const shown = () =>
      ["forest", "water"].filter(
        (tier) =>
          screen.getByTestId(`rock-paper-scissors.panel.scene.${tier}`).dataset
            .shown === "yes"
      );
    renderPanel(visitor, { stayOnRoster: true, openTable: vi.fn() });
    expect(shown()).toEqual(["forest"]);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.water"));
    expect(shown()).toEqual(["water"]);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.forest"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    expect(shown()).toEqual(["forest"]);
    cleanup();
    // at Deep Waters' table, the sea's, and the village's while it's selected
    renderPanel(
      { ...visitor, id: "rock-paper-scissors-lobby-water-1" },
      { stayOnRoster: true, openTable: vi.fn() }
    );
    expect(shown()).toEqual(["water"]);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.forest"));
    expect(shown()).toEqual(["forest"]);
  });

  it("opens Nightmares & Hexes' table too, with its background while selected", () => {
    const openTable = vi.fn();
    renderPanel(visitor, { stayOnRoster: true, openTable });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.hex"));
    expect(
      screen.getByTestId("rock-paper-scissors.panel.scene.hex").dataset.shown
    ).toBe("yes");
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    expect(openTable).toHaveBeenCalledWith("rock-paper-scissors-lobby-hex-1");
  });

  it("opens Visayan Terrors' table, in its background and glow while selected", () => {
    const openTable = vi.fn();
    renderPanel(visitor, { stayOnRoster: true, openTable });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.visayan"));
    expect(
      screen.getByTestId("rock-paper-scissors.panel.scene.visayan").dataset
        .shown
    ).toBe("yes");
    const enter = screen.getByTestId("rock-paper-scissors.roster.enter");
    expect(enter.dataset.tier).toBe("visayan");
    fireEvent.click(enter);
    expect(openTable).toHaveBeenCalledWith(
      "rock-paper-scissors-lobby-visayan-1"
    );
  });

  it("lights Lock Selection in the selected roster's glow and onyx", () => {
    renderPanel(visitor, { stayOnRoster: true, openTable: vi.fn() });
    const enter = () => screen.getByTestId("rock-paper-scissors.roster.enter");
    expect(enter().dataset.tier).toBe("forest");
    assets.file.mockClear();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.hex"));
    expect(enter().dataset.tier).toBe("hex");
    expect(enter().style.getPropertyValue("--game-molten")).toBe(
      "var(--game-hex-molten)"
    );
    expect(assets.file.mock.calls.map(([key]) => key)).toContain(
      ART.placeBetFaceHex
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.water"));
    expect(enter().dataset.tier).toBe("water");
  });

  it("opens Visayan Pantheon's table, at 6,000 and up with no limit", () => {
    const openTable = vi.fn();
    renderPanel(visitor, { stayOnRoster: true, openTable });
    const gods = screen.getByTestId("rock-paper-scissors.roster.pantheon");
    expect(
      screen.getByTestId("rock-paper-scissors.roster.pantheon.stakes")
        .textContent
    ).toBe('rock-paper-scissors.roster.stakes.over {"min":"6,000.00"}');
    // in its own glow
    expect(
      screen.getByTestId("rock-paper-scissors.roster.pantheon.stakes").style
        .color
    ).toBe("var(--game-pantheon-ember-hot)");
    fireEvent.click(gods);
    expect(
      screen.getByTestId("rock-paper-scissors.panel.scene.pantheon").dataset
        .shown
    ).toBe("yes");
    const enter = screen.getByTestId("rock-paper-scissors.roster.enter");
    expect(enter.dataset.tier).toBe("pantheon");
    fireEvent.click(enter);
    expect(openTable).toHaveBeenCalledWith(
      "rock-paper-scissors-lobby-pantheon-1"
    );
  });

  it("enters this tier's seat page without moving the player", () => {
    const openTable = vi.fn();
    renderPanel(visitor, { stayOnRoster: true, openTable });
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    expect(openTable).not.toHaveBeenCalled();
    expect(screen.queryByTestId("rock-paper-scissors.roster")).toBeNull();
  });

  it("opens the seat page once a table is locked in, and goes back to it", () => {
    onRoster();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.enter"));
    expect(screen.queryByTestId("rock-paper-scissors.roster")).toBeNull();
    expect(screen.getByTestId("rock-paper-scissors.seatPage")).toBeTruthy();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.roster.back"));
    expect(screen.getByTestId("rock-paper-scissors.roster")).toBeTruthy();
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

  it("shows the seat page, not the game, until the visitor is seated", () => {
    renderPanel(visitor);
    const page = screen.getByTestId("rock-paper-scissors.seatPage");
    expect(page.textContent).toContain("rock-paper-scissors.seatPage.lobby");
    expect(page.textContent).toContain('{"free":1,"seats":2}');
    expect(screen.queryByTestId("rock-paper-scissors.battle")).toBeNull();
    expect(screen.queryByTestId("rock-paper-scissors.history")).toBeNull();
    cleanup();
    renderPanel(view());
    expect(screen.queryByTestId("rock-paper-scissors.seatPage")).toBeNull();
    expect(screen.getByTestId("rock-paper-scissors.battle")).toBeTruthy();
  });

  it("says when the AI's one seat is taken", () => {
    renderPanel(
      view({
        id: "rock-paper-scissors-ai-1",
        kind: "ai",
        yourSeat: -1,
        seats: [seat("ada", "Ada", "playing")],
      })
    );
    expect(screen.queryByTestId("rock-paper-scissors.signup")).toBeNull();
    expect(
      screen.getByTestId("rock-paper-scissors.seatPage").textContent
    ).toContain("rock-paper-scissors.aiTaken");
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

  it("joins the queue at the stake its chip picks", () => {
    const act = renderPanel(quick());
    expect(screen.getByTestId("rock-paper-scissors.bet").textContent).toContain(
      'rock-paper-scissors.queue.waitingCount {"waiting":1}'
    );
    fireEvent.click(screen.getByTestId("rock-paper-scissors.chip.1000"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.queue.1000"));
    expect(act).toHaveBeenCalledWith({ type: "queue", amount: 1000 });
  });

  it("steps through the stakes with minus and plus", () => {
    renderPanel(quick());
    const less = screen.getByTestId(
      "rock-paper-scissors.bet.less"
    ) as HTMLButtonElement;
    expect(less.disabled).toBe(true);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.bet.more"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.bet.more"));
    expect(screen.getByTestId("rock-paper-scissors.wager").textContent).toBe(
      'rock-paper-scissors.bet.chips {"amount":"1,500"}'
    );
    expect(
      (screen.getByTestId("rock-paper-scissors.bet.more") as HTMLButtonElement)
        .disabled
    ).toBe(true);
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
  it("shows the resident AI as the Dealer, challenged like anyone", () => {
    const act = renderPanel(
      view({
        seats: [
          seat("me", "SwiftOtter42"),
          null,
          null,
          { ...seat("@ai", "Dealer"), avatar: "square", ai: true },
        ],
      })
    );
    const ai = screen.getByTestId("rock-paper-scissors.seat.3");
    expect(ai.textContent).toContain("rock-paper-scissors.ai.name");
    expect(ai.textContent).toContain("rock-paper-scissors.status.resident");
    fireEvent.click(ai);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.player.challenge"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.challenge.send"));
    expect(act).toHaveBeenCalledWith({
      type: "challenge",
      seat: 3,
      amount: 100,
      spot: "3",
    });
  });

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

  it("challenges a player waiting at the quick-match table, at their stake", () => {
    const act = renderPanel(
      view({
        id: "rock-paper-scissors-quick-1",
        kind: "quick",
        seats: [seat("me", "SwiftOtter42"), seat("ada", "Ada", "queued", 1000)],
      })
    );
    expect(
      screen.getByTestId("rock-paper-scissors.seat.1.stake").textContent
    ).toBe('rock-paper-scissors.seat.lookingAt {"stake":"1,000"}');
    fireEvent.click(screen.getByTestId("rock-paper-scissors.seat.1"));
    expect(
      screen.getByTestId("rock-paper-scissors.player").textContent
    ).toContain("rock-paper-scissors.seat.lookingAt");
    fireEvent.click(screen.getByTestId("rock-paper-scissors.player.challenge"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.challenge.send"));
    expect(act).toHaveBeenCalledWith({
      type: "challenge",
      seat: 1,
      amount: 1000,
      spot: "3",
    });
  });

  it("lets a player waiting in the queue accept, and says it leaves the queue", () => {
    renderPanel(
      view({
        id: "rock-paper-scissors-quick-1",
        kind: "quick",
        seats: [seat("me", "SwiftOtter42", "queued", 500), seat("ada", "Ada")],
        incoming: [
          { seat: 1, name: "Ada", stake: 300, hearts: 3, expiresAt: 25_000 },
        ],
      })
    );
    expect(
      (screen.getByTestId("rock-paper-scissors.accept.1") as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "rock-paper-scissors.prompt.leavesQueue"
    );
  });

  it("puts the seats below the bet bar", () => {
    renderPanel(view({ id: "rock-paper-scissors-quick-1", kind: "quick" }));
    const bar = screen.getByTestId("rock-paper-scissors.bet");
    const seats = screen.getByTestId("rock-paper-scissors.seats");
    expect(
      bar.compareDocumentPosition(seats) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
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

  it("burns the timer down with the round's time, full otherwise", () => {
    // the round runs 1 s to 11 s: at 5 s, 60% of it is left
    renderPanel(view({ yourGame: inRound() }), { now: 5_000 });
    const timer = () => screen.getByTestId("rock-paper-scissors.status");
    expect(timer().dataset.left).toBe("0.60");
    cleanup();
    renderPanel(view({ yourGame: inRound() }), { now: 500 });
    expect(timer().dataset.left).toBe("1.00");
    expect(timer().dataset.lit).toBe("on");
    cleanup();
    // no match running: the gold fades out
    renderPanel(view());
    expect(timer().dataset.left).toBe("1.00");
    expect(timer().dataset.lit).toBe("off");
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
    expect(screen.getByTestId("rock-paper-scissors.reveal.1").textContent).toBe(
      "rock-paper-scissors.card.scissors"
    );
    expect(
      screen.getByTestId("rock-paper-scissors.side.1").textContent
    ).toContain("rock-paper-scissors.reveal.auto");
    expect(screen.getByTestId("rock-paper-scissors.seats")).toBeTruthy();
  });

  it("turns the opponent's card face up when the round is revealed", () => {
    renderPanel(view({ yourGame: inRound() }));
    const card = () => screen.getByTestId("rock-paper-scissors.side.1.card");
    expect(card().dataset.face).toBe("down");
    cleanup();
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
    expect(card().dataset.face).toBe("up");
    expect(card().textContent).toContain("rock-paper-scissors.card.scissors");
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

  it("plays for the bet its chips and plus set", () => {
    const act = renderPanel(ai());
    fireEvent.click(screen.getByTestId("rock-paper-scissors.chip.600"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.bet.more"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.bet.more"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.play"));
    expect(act).toHaveBeenCalledWith({ type: "play", amount: 800 });
  });

  it("keeps the bet within the table's limits", () => {
    renderPanel(ai());
    expect(
      (screen.getByTestId("rock-paper-scissors.bet.less") as HTMLButtonElement)
        .disabled
    ).toBe(true);
    fireEvent.click(screen.getByTestId("rock-paper-scissors.chip.1000"));
    expect(
      (screen.getByTestId("rock-paper-scissors.bet.more") as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("pays 1 : 1 at the AI's tables and the pot elsewhere", () => {
    renderPanel(ai());
    expect(
      screen.getByTestId("rock-paper-scissors.payouts").textContent
    ).toContain("rock-paper-scissors.payouts.winAi");
    cleanup();
    renderPanel(view());
    expect(
      screen.getByTestId("rock-paper-scissors.payouts").textContent
    ).toContain("rock-paper-scissors.payouts.winPot");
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

describe("the arena and the boards", () => {
  it("names the hands as fighters, with what they beat, and lets them be picked only in a round", () => {
    renderPanel(view());
    const tikbalang = screen.getByTestId(
      "rock-paper-scissors.pick.rock"
    ) as HTMLButtonElement;
    expect(tikbalang.textContent).toBe(
      "rock-paper-scissors.card.rock" +
        "rock-paper-scissors.card.rock.kind" +
        "rock-paper-scissors.card.rock.hand" +
        "rock-paper-scissors.card.rock.handNote" +
        'rock-paper-scissors.beats {"name":"rock-paper-scissors.card.scissors"}'
    );
    expect(tikbalang.disabled).toBe(true);
    cleanup();
    renderPanel(view({ yourGame: inRound() }));
    expect(
      (screen.getByTestId("rock-paper-scissors.pick.rock") as HTMLButtonElement)
        .disabled
    ).toBe(false);
  });

  it("lists the match's rounds, newest first, from the viewer's side", () => {
    renderPanel(
      view({
        yourGame: inRound({
          yourSide: 1,
          history: [
            {
              round: 2,
              cards: ["rock", "paper"],
              autoPicked: [false, false],
              loser: 0,
            },
            {
              round: 1,
              cards: ["rock", "rock"],
              autoPicked: [false, false],
              loser: null,
            },
          ],
        }),
      })
    );
    const rows = screen
      .getByTestId("rock-paper-scissors.history")
      .querySelectorAll("li");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toBe(
      "rock-paper-scissors.card.paperrock-paper-scissors.history.vsrock-paper-scissors.card.rockrock-paper-scissors.history.win"
    );
    expect(rows[1]!.textContent).toContain("rock-paper-scissors.history.tie");
  });

  it("says when there are no rounds yet", () => {
    renderPanel(view());
    expect(
      screen.getByTestId("rock-paper-scissors.history").textContent
    ).toContain("rock-paper-scissors.history.empty");
  });

  it("shows the brand and the balance as text until the art loads", () => {
    renderPanel(view());
    expect(screen.getByTestId("rock-paper-scissors.brand").textContent).toBe(
      "rock-paper-scissors.brand"
    );
    expect(screen.getByTestId("rock-paper-scissors.balance").textContent).toBe(
      'rock-paper-scissors.balance {"amount":"10,000.00"}'
    );
  });

  // (this test environment has no local storage: the choice holds for the page)
  it("toggles the moving background in its settings", () => {
    renderPanel(view());
    const scene = () =>
      screen.getByTestId("rock-paper-scissors.panel.scene").dataset.moving;
    expect(scene()).toBe("on");
    expect(
      screen.queryByTestId("rock-paper-scissors.settings.pane")
    ).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    const toggle = screen.getByTestId("rock-paper-scissors.settings.motion");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(scene()).toBe("off");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByTestId("rock-paper-scissors.settings.pane")
    ).toBeNull();
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings"));
    fireEvent.click(screen.getByTestId("rock-paper-scissors.settings.motion"));
    expect(scene()).toBe("on");
  });

  it("shows the balance with two decimals, up to 999,999,999.00", () => {
    renderPanel(view(), { balance: 999_999_999 });
    expect(screen.getByTestId("rock-paper-scissors.balance").textContent).toBe(
      'rock-paper-scissors.balance {"amount":"999,999,999.00"}'
    );
  });
});
