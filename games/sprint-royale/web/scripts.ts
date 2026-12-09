// The practice table's prearranged boards: the tutorial's lessons and the
// development testing tool's scenarios (slots-demo's tutorial, gameplay-demo
// and regular-win-examples configs). Each is a series of real results that
// the practice table draws through the game's own rules.
import { RULES } from "../rules/config";
import type { ReelResult } from "../rules/slots";

export const regularWinMatchCounts = [3, 4, 5] as const;
export type RegularWinMatchCount = (typeof regularWinMatchCounts)[number];

const trophies = [
  ["trophy", "shoes", "bib"],
  ["trophy", "bottle", "energy-drink"],
  ["trophy", "medal", "cap"],
  ["trophy", "shoes", "stopwatch"],
  ["trophy", "cap", "shoes"],
] as const satisfies ReelResult;

/**
 * Each pays the top line only. In the three-match board, Reel 5's trophy
 * shows that a match ends at the first mismatch.
 */
export const regularWinExamples = {
  3: [
    trophies[0],
    trophies[1],
    trophies[2],
    ["bib", "shoes", "stopwatch"],
    trophies[4],
  ],
  4: [
    trophies[0],
    trophies[1],
    trophies[2],
    trophies[3],
    ["cap", "cap", "shoes"],
  ],
  5: trophies,
} as const satisfies Record<RegularWinMatchCount, ReelResult>;

export const tutorialSteps = [
  "interface",
  "paylines",
  "bet",
  "spin",
  "win",
  "wild",
  "free-spins",
  "bonus",
] as const;
export type TutorialStep = (typeof tutorialSteps)[number];

/** The Total Bet the tutorial's bet lesson asks for. */
export const tutorialBet = 300;

const noWin: ReelResult = [
  ["cap", "shoes", "bib"],
  ["stopwatch", "bottle", "energy-drink"],
  ["bottle", "medal", "cap"],
  ["bib", "shoes", "stopwatch"],
  ["trophy", "cap", "shoes"],
];
const lessonWin = regularWinExamples[3];
const lessonWild: ReelResult = [
  lessonWin[0],
  ["wild", "bottle", "energy-drink"],
  lessonWin[2],
  lessonWin[3],
  lessonWin[4],
];
const lessonScatter: ReelResult = [
  ["scatter", "shoes", "bib"],
  noWin[1],
  ["bottle", "scatter", "cap"],
  noWin[3],
  ["trophy", "cap", "scatter"],
];
const lessonBonus: ReelResult = [
  ["bonus", "shoes", "bib"],
  noWin[1],
  ["bottle", "bonus", "cap"],
  noWin[3],
  ["trophy", "cap", "bonus"],
];

export const tutorialBoards: Partial<
  Record<TutorialStep, readonly ReelResult[]>
> = {
  spin: [noWin],
  win: [lessonWin],
  wild: [lessonWild],
  "free-spins": [
    lessonScatter,
    lessonWin,
    ...Array<ReelResult>(RULES.freeSpinCount - 1).fill(noWin),
  ],
  bonus: [lessonBonus],
};

const base: ReelResult = [
  ["trophy", "shoes", "cap"],
  ["stopwatch", "wild", "energy-drink"],
  ["bottle", "medal", "medal"],
  ["bib", "shoes", "stopwatch"],
  ["cap", "bottle", "shoes"],
];
const regular: ReelResult = [
  ["trophy", "shoes", "cap"],
  ["wild", "medal", "energy-drink"],
  ["trophy", "bottle", "medal"],
  base[3],
  base[4],
];
const wilds = ["wild", "wild", "wild"] as const;
const big: ReelResult = [wilds, wilds, wilds, wilds, wilds];
const scatter: ReelResult = [
  ["trophy", "shoes", "scatter"],
  base[1],
  ["scatter", "medal", "medal"],
  base[3],
  ["cap", "scatter", "shoes"],
];
const bonus: ReelResult = [
  ["bonus", "shoes", "cap"],
  base[1],
  ["bottle", "bonus", "medal"],
  base[3],
  ["cap", "bottle", "bonus"],
];

export const demoShowcaseSteps = [
  "base",
  "regular",
  "big",
  "free-spins",
  "bonus",
] as const;
export const demoScenarioGroups = [
  { id: "base", steps: ["base"] },
  { id: "regular", steps: ["match-3", "match-4", "match-5", "regular"] },
  { id: "special", steps: ["big"] },
  { id: "features", steps: ["free-spins", "bonus", "showcase"] },
] as const;
export type DemoScenario = (typeof demoScenarioGroups)[number]["steps"][number];
export type DemoStep = Exclude<DemoScenario, "showcase">;

export const demoScripts = {
  base: { bet: RULES.initialBet, boards: [base] },
  regular: { bet: RULES.initialBet, boards: [regular] },
  "match-3": { bet: RULES.initialBet, boards: [regularWinExamples[3]] },
  "match-4": { bet: RULES.initialBet, boards: [regularWinExamples[4]] },
  "match-5": { bet: RULES.initialBet, boards: [regularWinExamples[5]] },
  big: { bet: 30_000, boards: [big] },
  "free-spins": {
    bet: RULES.initialBet,
    // The paid trigger, then a win and a retrigger among the fifteen Free Spins.
    boards: [
      scatter,
      regular,
      scatter,
      ...Array<ReelResult>(
        RULES.freeSpinCount + RULES.freeSpinRetriggerCount - 2
      ).fill(base),
    ],
  },
  bonus: { bet: RULES.initialBet, boards: [bonus] },
} satisfies Record<DemoStep, { bet: number; boards: readonly ReelResult[] }>;

/** A board with no line win, Scatters or Bonus symbols. */
export const quietBoard = noWin;
