// live-roulette's figures for its GAME.md, worked out from the rules
// themselves: each bet's payout and return come from wheel.ts's settle over
// every pocket, so the document can't say other than what the game pays.
// npm run docs:write puts them in; docs:check fails when they are stale.
import {
  count,
  leversTable,
  mdTable,
  percent,
  seconds,
  tablesTable,
  type Figures,
} from "@game-demos/shared/game-doc";
import { liveRouletteMeta } from "./meta";
import {
  CHIP_VALUES,
  HISTORY_LENGTH,
  MAX_STAKE,
  SEATS,
  SETTLE_BY_MS,
} from "./rules/engine";
import { liveRouletteSkins } from "./skins/skins";
import {
  PAYS,
  POCKETS,
  SPOTS,
  settle,
  type BetKind,
  type BetSpot,
} from "./rules/wheel";

const NAMES: Readonly<Record<BetKind, string>> = {
  straight: "Straight up",
  split: "Split",
  street: "Street",
  trio: "Trio (0-1-2, 0-2-3)",
  corner: "Corner",
  "first-four": "First four (0-1-2-3)",
  "six-line": "Six line",
  column: "Column",
  dozen: "Dozen",
  red: "Red",
  black: "Black",
  odd: "Odd",
  even: "Even",
  low: "Low (1-18)",
  high: "High (19-36)",
};

/** What one chip on a spot gets back on each pocket. */
const returns = (spot: BetSpot): number[] =>
  Array.from(
    { length: POCKETS },
    (_, n) => settle({ [spot.id]: 1 }, n).returned
  );

export interface KindFigures {
  kind: BetKind;
  spots: number;
  covers: number;
  /** To one: what a winning chip wins, its stake aside. */
  pays: number;
  hit: number;
  rtp: number;
}

/** Each kind of bet, as settle pays it: one row per kind, the same for each of its spots. */
export function kinds(): KindFigures[] {
  const rows: KindFigures[] = [];
  for (const kind of Object.keys(PAYS) as BetKind[]) {
    const spots = SPOTS.filter((s) => s.kind === kind);
    const each = spots.map((spot) => {
      const back = returns(spot);
      const wins = back.filter((r) => r > 0);
      return {
        covers: wins.length,
        pays: Math.max(...back) - 1,
        rtp: back.reduce((a, b) => a + b, 0) / POCKETS,
      };
    });
    const first = each[0]!;
    if (
      each.some(
        (e) =>
          e.covers !== first.covers ||
          e.pays !== first.pays ||
          e.rtp !== first.rtp
      )
    )
      throw new Error(`${kind}: its spots don't all pay alike`);
    rows.push({
      kind,
      spots: spots.length,
      covers: first.covers,
      pays: first.pays,
      hit: first.covers / POCKETS,
      rtp: first.rtp,
    });
  }
  return rows;
}

export function figures(): Figures {
  const table = kinds();
  const rtps = table.map((k) => k.rtp);
  const low = Math.min(...rtps);
  const high = Math.max(...rtps);
  const best = Math.max(...table.map((k) => k.pays + 1));
  const evenMoney = table.find((k) => k.kind === "red")!;
  const straight = table.find((k) => k.kind === "straight")!;
  // Kinds that cover as many numbers and pay alike move together.
  const groups = new Map<string, KindFigures[]>();
  for (const k of table) {
    const key = `${k.covers}:${k.pays}`;
    groups.set(key, [...(groups.get(key) ?? []), k]);
  }
  const levers: (string | number)[][] = [
    ...[...groups.values()].map((ks) => {
      const k = ks[0]!;
      return [
        `${ks.map((x) => NAMES[x.kind]).join(", ")}: what it pays`,
        ks.map((x) => `\`PAYS["${x.kind}"]\``).join(", "),
        `${k.pays} to 1`,
        "1 to 1",
        percent((k.covers * k.pays) / POCKETS),
        percent((k.covers * (k.pays + 2)) / POCKETS),
      ];
    }),
    [
      "Zeros on the wheel (every bet)",
      "`WHEEL_ORDER`",
      `1 (${POCKETS} pockets)`,
      "1 zero",
      "—",
      percent((straight.covers * (straight.pays + 1)) / (POCKETS + 1)),
    ],
    [
      "Even-money bets when zero comes up",
      "`settle`",
      "lose",
      "half back (la partage)",
      "—",
      percent(evenMoney.rtp + 0.5 / POCKETS),
    ],
  ];
  return {
    limits: [
      mdTable(
        ["Limit", "Value", "In the code"],
        [
          [
            "Chip values",
            CHIP_VALUES.map(count).join(", "),
            "`CHIP_VALUES`, rules/engine.ts",
          ],
          [
            "Most chips on the layout in a round",
            count(MAX_STAKE),
            "`MAX_STAKE`",
          ],
          ["Seats per table", count(SEATS), "`SEATS`"],
          [
            "A spin is paid at the latest after",
            seconds(SETTLE_BY_MS),
            "`SETTLE_BY_MS`",
          ],
          [
            "Results kept in the history",
            count(HISTORY_LENGTH),
            "`HISTORY_LENGTH`",
          ],
        ]
      ),
      tablesTable(liveRouletteMeta.tables, liveRouletteSkins.default.id, SEATS),
    ].join("\n\n"),
    payouts: mdTable(
      ["Bet", "Spots on the layout", "Numbers covered", "Pays (to 1)"],
      table.map((k) => [NAMES[k.kind], k.spots, k.covers, k.pays])
    ),
    rtp: [
      mdTable(
        ["Bet", "Wins on", "Chance of a win", "RTP", "House edge"],
        table.map((k) => [
          NAMES[k.kind],
          `${k.covers} of ${POCKETS}`,
          percent(k.hit, 2),
          percent(k.rtp),
          percent(1 - k.rtp),
        ])
      ),
      low === high
        ? `Every bet returns ${percent(low)}, so the game's RTP is ${percent(low)} whatever the mix of bets.`
        : `The bets return from ${percent(low)} to ${percent(high)}: the game's RTP depends on the mix of bets.`,
      `The largest return in one round: ${count(best * MAX_STAKE)} chips (${count(MAX_STAKE)} on one number, paid ${best - 1} to 1 plus the stake).`,
    ].join("\n\n"),
    levers: leversTable(levers),
  };
}
