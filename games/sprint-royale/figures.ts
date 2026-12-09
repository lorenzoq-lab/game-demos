// sprint-royale's figures for its GAME.md: the pay table and limits from
// config.ts, the chips as slots.ts rounds them, and the RTP and its levers
// from rules/rtp.ts, the exact maths that rtp.test.ts holds to the engine.
// npm run docs:write puts them in; docs:check fails when they are stale.
import {
  count,
  leversTable,
  mdTable,
  oneIn,
  percent,
  seconds,
  tablesTable,
  type Figures,
} from "@game-demos/shared/game-doc";
import { en_US } from "./i18n/en_US";
import { sprintRoyaleMeta } from "./meta";
import {
  BONUS,
  PAYLINES,
  PAYOUT_GROUPS,
  PAYTABLE,
  RULES,
  SYMBOL_WEIGHTS,
} from "./rules/config";
import { SEATS, SETTLE_BY_MS } from "./rules/engine";
import { CURRENT, slotReturn, type SlotMaths } from "./rules/rtp";
import { lineAward } from "./rules/slots";
import { SYMBOL_IDS, type PayingSymbol, type SymbolId } from "./rules/symbols";
import { sprintRoyaleSkins } from "./skins/skins";

const name = (id: SymbolId): string =>
  (en_US as Record<string, string>)[`sprint-royale.symbol.${id}`] ?? id;
const times = (n: number): string => `${count(n)} ×`;
const COUNTS = [3, 4, 5] as const;

/** The RTP before rounding with `change` made to the maths. */
const rtpWith = (change: Partial<SlotMaths>): string =>
  percent(slotReturn({ ...CURRENT, ...change }).total);

/** A pay-table tier scaled by `factor`. */
function scaled(
  symbols: readonly PayingSymbol[],
  factor: number
): SlotMaths["paytable"] {
  const table = { ...PAYTABLE };
  for (const symbol of symbols)
    table[symbol] = {
      3: PAYTABLE[symbol][3] * factor,
      4: PAYTABLE[symbol][4] * factor,
      5: PAYTABLE[symbol][5] * factor,
    };
  return table;
}

function levers(): (string | number)[][] {
  const rows: (string | number)[][] = SYMBOL_IDS.map((id) => [
    `${name(id)}: its weight`,
    `\`SYMBOL_WEIGHTS["${id}"]\``,
    count(SYMBOL_WEIGHTS[id]),
    "1",
    rtpWith({ weights: { ...SYMBOL_WEIGHTS, [id]: SYMBOL_WEIGHTS[id] - 1 } }),
    rtpWith({ weights: { ...SYMBOL_WEIGHTS, [id]: SYMBOL_WEIGHTS[id] + 1 } }),
  ]);
  for (const group of PAYOUT_GROUPS)
    rows.push([
      `Pay table, ${group.id} tier (${group.symbols.map(name).join(", ")})`,
      "`PAYTABLE`",
      "as in section 4",
      "× 1.1",
      rtpWith({ paytable: scaled(group.symbols, 1 / 1.1) }),
      rtpWith({ paytable: scaled(group.symbols, 1.1) }),
    ]);
  const all = Object.keys(PAYTABLE) as PayingSymbol[];
  rows.push([
    "Pay table, every line award",
    "`PAYTABLE`",
    "as in section 4",
    "× 1.1",
    rtpWith({ paytable: scaled(all, 1 / 1.1) }),
    rtpWith({ paytable: scaled(all, 1.1) }),
  ]);
  const step = (
    lever: string,
    where: string,
    key: keyof SlotMaths,
    now: number
  ): (string | number)[] => [
    lever,
    where,
    count(now),
    "1",
    rtpWith({ [key]: now - 1 }),
    rtpWith({ [key]: now + 1 }),
  ];
  rows.push(
    step(
      "Free Spins a feature awards",
      "`RULES.freeSpinCount`",
      "freeSpinCount",
      RULES.freeSpinCount
    ),
    step(
      "Free Spins a retrigger adds",
      "`RULES.freeSpinRetriggerCount`",
      "retriggerCount",
      RULES.freeSpinRetriggerCount
    ),
    [
      "Free Spins one feature can award in all",
      "`RULES.maxFreeSpinsPerFeature`",
      count(RULES.maxFreeSpinsPerFeature),
      "5",
      rtpWith({ maxFreeSpins: RULES.maxFreeSpinsPerFeature - 5 }),
      rtpWith({ maxFreeSpins: RULES.maxFreeSpinsPerFeature + 5 }),
    ],
    step(
      "Scatters that start Free Spins",
      "`RULES.scatterSymbols`",
      "scatterSymbols",
      RULES.scatterSymbols
    ),
    step(
      "Bonus symbols that start Sprint Finish",
      "`RULES.bonusSymbols`",
      "bonusSymbols",
      RULES.bonusSymbols
    ),
    step(
      "Flags picked in Sprint Finish",
      "`BONUS.selections`",
      "bonusSelections",
      BONUS.selections
    ),
    [
      "Every Sprint Finish flag",
      "`BONUS.rewards`",
      BONUS.rewards.join(", "),
      "1 Line Bet",
      rtpWith({ bonusRewards: BONUS.rewards.map((r) => r - 1) }),
      rtpWith({ bonusRewards: BONUS.rewards.map((r) => r + 1) }),
    ]
  );
  return rows;
}

export function figures(): Figures {
  const exact = slotReturn(CURRENT);
  const levels = RULES.betLevels.map((bet) => slotReturn(CURRENT, bet));
  const top = Math.max(
    ...Object.values(PAYTABLE).flatMap((p) => COUNTS.map((c) => p[c]))
  );
  const totalWeight = SYMBOL_IDS.reduce((s, id) => s + SYMBOL_WEIGHTS[id], 0);
  const bestFlags = [...BONUS.rewards]
    .sort((a, b) => b - a)
    .slice(0, BONUS.selections)
    .reduce((a, b) => a + b, 0);
  const tier = (symbol: PayingSymbol): string =>
    PAYOUT_GROUPS.find((g) =>
      (g.symbols as readonly PayingSymbol[]).includes(symbol)
    )!.id;
  return {
    limits: [
      mdTable(
        ["Limit", "Value", "In the code"],
        [
          [
            "Total Bet levels (chips)",
            RULES.betLevels.map(count).join(", "),
            "`RULES.betLevels`, rules/config.ts",
          ],
          [
            "Total Bet a new machine starts at",
            count(RULES.initialBet),
            "`RULES.initialBet`",
          ],
          ["Smallest Total Bet", count(RULES.minimumBet), "`RULES.minimumBet`"],
          ["Largest Total Bet", count(RULES.maximumBet), "`RULES.maximumBet`"],
          [
            "Paylines (each plays a third of the Total Bet)",
            PAYLINES.map((l) => l.id).join(", "),
            "`PAYLINES`",
          ],
          [
            "A win shows as a Big Win from",
            `${times(RULES.bigWinBetMultiple)} the Total Bet`,
            "`RULES.bigWinBetMultiple`",
          ],
          ["Machines per table", count(SEATS), "`SEATS`, rules/engine.ts"],
          [
            "A spin is paid at the latest after",
            seconds(SETTLE_BY_MS),
            "`SETTLE_BY_MS`",
          ],
        ]
      ),
      tablesTable(sprintRoyaleMeta.tables, sprintRoyaleSkins.default.id, SEATS),
    ].join("\n\n"),
    payouts: [
      mdTable(
        ["Symbol", "Tier", "3 in a row", "4 in a row", "5 in a row"],
        (Object.keys(PAYTABLE) as PayingSymbol[]).map((symbol) => [
          name(symbol),
          tier(symbol),
          ...COUNTS.map((c) => times(PAYTABLE[symbol][c])),
        ])
      ),
      `Multiples of the Line Bet. In chips at the opening Total Bet of ${count(RULES.initialBet)} (a Line Bet of ${count(Number((RULES.initialBet / PAYLINES.length).toFixed(2)))}, each award rounded once):`,
      mdTable(
        ["Symbol", "3 in a row", "4 in a row", "5 in a row"],
        (Object.keys(PAYTABLE) as PayingSymbol[]).map((symbol) => [
          name(symbol),
          ...COUNTS.map((c) =>
            lineAward(RULES.initialBet, PAYTABLE[symbol][c])
          ),
        ])
      ),
      mdTable(
        ["Feature", "Starts on", "Awards"],
        [
          [
            "Free Spins",
            `${RULES.scatterSymbols} or more ${name("scatter")} anywhere`,
            `${RULES.freeSpinCount} spins at the locked Total Bet; ${RULES.scatterSymbols} or more during them add ${RULES.freeSpinRetriggerCount}, up to ${RULES.maxFreeSpinsPerFeature} in all`,
          ],
          [
            "Sprint Finish",
            `${RULES.bonusSymbols} or more ${name("bonus")} anywhere`,
            `${BONUS.selections} picks of ${BONUS.rewards.length} hidden flags worth ${BONUS.rewards.join(", ")} × the Line Bet`,
          ],
        ]
      ),
    ].join("\n\n"),
    rtp: [
      mdTable(
        ["Total Bet", "Line wins", "Sprint Finish", "Free Spins", "RTP"],
        [
          ...levels.map((r) => [
            count(r.bet!),
            percent(r.lines),
            percent(r.bonus),
            percent(r.freeSpins),
            percent(r.total),
          ]),
          [
            "before rounding",
            percent(exact.lines),
            percent(exact.bonus),
            percent(exact.freeSpins),
            percent(exact.total),
          ],
        ]
      ),
      mdTable(
        ["Figure", "Value"],
        [
          ["A spin pays at least one line", percent(exact.lineHit, 2)],
          [
            "Free Spins start (or retrigger) on a spin",
            oneIn(exact.freeSpinsChance),
          ],
          ["Sprint Finish starts on a spin", oneIn(exact.bonusChance)],
          [
            "Free Spins a feature plays, on average",
            count(Number(exact.freeSpinsPerFeature.toFixed(3))),
          ],
          [
            "A Sprint Finish is worth, on average",
            `${times(Number(exact.bonusWorth.toFixed(3)))} the Total Bet`,
          ],
          ["Largest line win on one spin", `${times(top)} the Total Bet`],
          [
            "Largest Sprint Finish",
            `${times(Number((bestFlags / PAYLINES.length).toFixed(3)))} the Total Bet`,
          ],
        ]
      ),
      mdTable(
        ["Symbol", "Weight", "Chance per cell"],
        SYMBOL_IDS.map((id) => [
          name(id),
          SYMBOL_WEIGHTS[id],
          percent(SYMBOL_WEIGHTS[id] / totalWeight, 2),
        ])
      ),
    ].join("\n\n"),
    levers: [
      `The RTP before rounding is ${percent(exact.total)}; each row changes one lever and keeps the rest.`,
      leversTable(levers()),
    ].join("\n\n"),
  };
}
