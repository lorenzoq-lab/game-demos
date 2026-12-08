// hello's figures for its GAME.md, worked out by playing the rules: a bet on
// each spot, rolled on each face of the die through tickState, so the document
// says what the engine pays. npm run docs:write puts them in; docs:check fails
// when they are stale.
import type { Rng } from "@casino/sdk";
import {
  count,
  leversTable,
  mdTable,
  percent,
  seconds,
  tablesTable,
  type Figures,
} from "@game-demos/shared/game-doc";
import { helloMeta } from "./meta";
import {
  applyAction,
  BETTING_MS,
  createState,
  MAX_BET,
  MIN_BET,
  RESULT_MS,
  SEATS,
  SPOTS,
  tickState,
  type Spot,
} from "./rules/engine";
import { helloSkins } from "./skins/skins";

const FACES = [1, 2, 3, 4, 5, 6] as const;
const NAMES: Readonly<Record<Spot, string>> = {
  high: "High (4-6)",
  low: "Low (1-3)",
};

/** What a bet of `amount` on `spot` gets back when the die shows `face`. */
export function returned(spot: Spot, face: number, amount = MIN_BET): number {
  const sat = applyAction(
    createState("figures"),
    { type: "sit", playerId: "p", seat: 0 },
    0
  );
  if (!sat.ok) throw new Error(sat.error);
  const bet = applyAction(
    sat.state,
    { type: "bet", playerId: "p", spot, amount },
    0
  );
  if (!bet.ok) throw new Error(bet.error);
  const rng: Rng = { int: () => face - 1 };
  const rolled = tickState(bet.state, rng, BETTING_MS);
  if (!rolled || rolled.state.lastRoll !== face)
    throw new Error(`no roll of ${face}`);
  return rolled.events
    .filter((e) => e.type === "chipsPaid")
    .reduce((sum, e) => sum + e.amount, 0);
}

export interface SpotFigures {
  spot: Spot;
  faces: number[];
  /** To one: what a winning bet wins, its stake aside. */
  pays: number;
  rtp: number;
}

export function spots(): SpotFigures[] {
  return SPOTS.map((spot) => {
    const back = FACES.map((face) => returned(spot, face) / MIN_BET);
    return {
      spot,
      faces: FACES.filter((_, i) => back[i]! > 0),
      pays: Math.max(...back) - 1,
      rtp: back.reduce((a, b) => a + b, 0) / FACES.length,
    };
  });
}

export function figures(): Figures {
  const table = spots();
  const rtps = table.map((s) => s.rtp);
  const each = table[0]!;
  if (
    table.some(
      (s) => s.pays !== each.pays || s.faces.length !== each.faces.length
    )
  )
    throw new Error("the levers assume both bets pay alike");
  const n = FACES.length;
  const wins = each.faces.length;
  return {
    limits: [
      mdTable(
        ["Limit", "Value", "In the code"],
        [
          [
            "Bet",
            `${count(MIN_BET)} to ${count(MAX_BET)} chips, one bet a round`,
            "`MIN_BET`, `MAX_BET`, rules/engine.ts",
          ],
          [
            "Betting stays open after the round's first bet for",
            seconds(BETTING_MS),
            "`BETTING_MS`",
          ],
          ["The result shows for", seconds(RESULT_MS), "`RESULT_MS`"],
        ]
      ),
      tablesTable(helloMeta.tables, helloSkins.default.id, SEATS),
    ].join("\n\n"),
    payouts: mdTable(
      ["Bet", "Wins on", "Pays (to 1)"],
      table.map((s) => [NAMES[s.spot], s.faces.join(", "), s.pays])
    ),
    rtp: [
      mdTable(
        ["Bet", "Chance of a win", "RTP", "House edge"],
        table.map((s) => [
          NAMES[s.spot],
          percent(s.faces.length / n, 2),
          percent(s.rtp),
          percent(1 - s.rtp),
        ])
      ),
      Math.min(...rtps) === Math.max(...rtps)
        ? `Both bets return ${percent(each.rtp)}: the game's RTP is ${percent(each.rtp)} whatever the player picks.`
        : `The bets return ${rtps.map((r) => percent(r)).join(" and ")}.`,
      `The largest return in one round: ${count((each.pays + 1) * MAX_BET)} chips.`,
    ].join("\n\n"),
    levers: leversTable([
      [
        "What a winning bet pays",
        "`bet.amount * 2`, `tickState`",
        `${each.pays} to 1`,
        "0.1 to 1",
        percent((wins * (each.pays + 0.9)) / n),
        percent((wins * (each.pays + 1.1)) / n),
      ],
      [
        "Faces each bet wins on",
        "`wins`, rules/engine.ts",
        `${wins} of ${n}`,
        "1 face",
        percent(((wins - 1) * (each.pays + 1)) / n),
        percent(((wins + 1) * (each.pays + 1)) / n),
      ],
    ]),
  };
}
