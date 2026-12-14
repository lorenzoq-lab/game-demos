// rock-paper-scissors's figures for its GAME.md, worked out by playing the
// rules: matches played out through applyAction and tickState, so the
// document says what the engine pays. npm run docs:write puts them in;
// docs:check fails when they are stale.
import type { ChipEvent, Rng } from "@casino/sdk";
import {
  count,
  leversTable,
  mdTable,
  percent,
  seconds,
  type Figures,
} from "@game-demos/shared/game-doc";
import { rockPaperScissorsMeta } from "./meta";
import { CARDS, type Card } from "./rules/cards";
import {
  AI_THINK_MS,
  applyAction,
  createState,
  QUEUE_HEARTS,
  RESIDENT_AI,
  runningGameOf,
  tickState,
  type RpsAction,
  type RpsState,
} from "./rules/engine";
import {
  AFK_AUTO_PICK_LIMIT,
  HEARTS_DEFAULT,
  HEARTS_MAX,
  HEARTS_MIN,
  MATCH_INTRO_MS,
  ROUND_GRACE_MS,
  ROUND_LOCKED_MS,
  ROUND_MS,
  ROUND_REVEAL_MS,
} from "./rules/match";
import {
  CHALLENGE_TTL_MS,
  kindOf,
  SEATS_BY_KIND,
  tableFor,
  TIER_STAKES,
  TIERS,
  type TableKind,
  type Tier,
} from "./rules/tables";
import { en_US } from "./i18n/en_US";
import { rockPaperScissorsSkins } from "./skins/skins";

const always = (value: number): Rng => ({ int: () => value });

function act(state: RpsState, action: RpsAction, now = 0) {
  const result = applyAction(state, action, always(0), now);
  if (!result.ok) throw new Error(result.error);
  return result;
}

const sit = (state: RpsState, playerId: string, seat: number) =>
  act(state, {
    type: "sit",
    playerId,
    seat,
    profile: { name: `Player_${playerId}`, avatar: "circle" },
  }).state;

const paid = (events: readonly ChipEvent[], playerId: string): number =>
  events
    .filter((e) => e.type === "chipsPaid" && e.playerId === playerId)
    .reduce((sum, e) => sum + e.amount, 0);

/**
 * The table's clock at the moment `playerId`'s round reveals, once both are
 * locked in (the match holds the reveal a moment: ROUND_LOCKED_MS).
 */
function reveal(
  state: RpsState,
  playerId: string,
  rng: Rng = always(0)
): { state: RpsState; events: ChipEvent[] } {
  const m = runningGameOf(state, playerId)?.match;
  if (!m || m.phase !== "in_round") throw new Error("no round to reveal");
  const step = tickState(state, rng, m.round.resolveAt);
  if (!step) throw new Error("the round did not resolve");
  return step;
}

/** Plays a two-player match out, `a` always winning: what each gets back. */
function playOut(state: RpsState): { a: number; b: number } {
  let s = state;
  let events: ChipEvent[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const m = runningGameOf(s, "a")?.match;
    if (!m || m.phase !== "in_round") break;
    s = act(
      s,
      { type: "pick", playerId: "a", card: "rock" },
      m.round.opensAt
    ).state;
    s = act(
      s,
      { type: "pick", playerId: "b", card: "scissors" },
      m.round.opensAt
    ).state;
    ({ state: s, events } = reveal(s, "a"));
  }
  return { a: paid(events, "a"), b: paid(events, "b") };
}

/** A quick match at `stake`: what the winner and loser get back. */
export function quickMatch(stake: number, tier: Tier = "forest") {
  let s = sit(sit(createState(tableFor(tier, "quick")), "a", 0), "b", 1);
  s = act(s, { type: "queue", playerId: "a", amount: stake }).state;
  s = act(s, { type: "queue", playerId: "b", amount: stake }).state;
  return playOut(s);
}

/** A lobby challenge at `stake`: what the winner and loser get back. */
export function challengeMatch(
  stake: number,
  hearts = HEARTS_MAX,
  tier: Tier = "forest"
) {
  let s = sit(sit(createState(tableFor(tier, "lobby")), "a", 0), "b", 1);
  s = act(s, {
    type: "challenge",
    playerId: "a",
    seat: 1,
    amount: stake,
    hearts,
  }).state;
  s = act(s, { type: "accept", playerId: "b", seat: 0 }).state;
  return playOut(s);
}

/**
 * A challenge to the resident AI in a lobby at `stake`, the player always on
 * `mine`, the AI on `ai`: what it pays the player.
 */
export function residentMatch(
  mine: Card,
  ai: Card,
  stake: number,
  tier: Tier = "forest"
): number {
  let s = sit(createState(tableFor(tier, "lobby")), "p", 0);
  s = act(s, {
    type: "challenge",
    playerId: "p",
    seat: s.seats.indexOf(RESIDENT_AI),
    amount: stake,
    hearts: HEARTS_DEFAULT,
  }).state;
  let events: ChipEvent[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const m = runningGameOf(s, "p")?.match;
    if (!m || m.phase !== "in_round") break;
    const { opensAt } = m.round;
    s = act(s, { type: "pick", playerId: "p", card: mine }, opensAt).state;
    const step = tickState(s, always(CARDS.indexOf(ai)), opensAt + AI_THINK_MS);
    if (!step) throw new Error("the AI did not pick");
    ({ state: s, events } = reveal(step.state, "p"));
  }
  return paid(events, "p");
}

/** An AI match for `wager`, the player always on `mine`, the AI on `ai`: what it pays. */
export function aiMatch(
  mine: Card,
  ai: Card,
  wager = TIER_STAKES.forest.min,
  tier: Tier = "forest"
): number {
  let s = sit(createState(tableFor(tier, "ai")), "p", 0);
  s = act(s, { type: "play", playerId: "p", amount: wager }).state;
  let events: ChipEvent[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const m = runningGameOf(s, "p")?.match;
    if (!m || m.phase !== "in_round") break;
    const { opensAt } = m.round;
    s = act(s, { type: "pick", playerId: "p", card: mine }, opensAt).state;
    const step = tickState(s, always(CARDS.indexOf(ai)), opensAt + AI_THINK_MS);
    if (!step) throw new Error("the AI did not pick");
    ({ state: s, events } = reveal(step.state, "p"));
  }
  return paid(events, "p");
}

/** One AI round: whether the player wins, loses or ties it, from the engine. */
function aiRound(mine: Card, ai: Card): "win" | "loss" | "tie" {
  let s = sit(createState("rock-paper-scissors-ai-1"), "p", 0);
  s = act(s, {
    type: "play",
    playerId: "p",
    amount: TIER_STAKES.forest.min,
  }).state;
  const m = runningGameOf(s, "p")!.match;
  if (m.phase !== "in_round") throw new Error("no round");
  const { opensAt } = m.round;
  s = act(s, { type: "pick", playerId: "p", card: mine }, opensAt).state;
  const picked = tickState(s, always(CARDS.indexOf(ai)), opensAt + AI_THINK_MS);
  if (!picked) throw new Error("the AI did not pick");
  const step = reveal(picked.state, "p");
  const after = step.state.games[0]?.match;
  const last = after && after.phase !== "ready" ? after.lastRound : null;
  if (!last) throw new Error("the round did not resolve");
  if (last.loser === null) return "tie";
  return last.loser === "p2" ? "win" : "loss";
}

/**
 * The chance the player wins an AI match, from the round odds the engine
 * gives (whatever card the player picks, the AI's is uniform) and the hearts:
 * ties replay, so only decisive rounds count.
 */
export function aiMatchWinChance(hearts = HEARTS_DEFAULT) {
  const tally = { win: 0, loss: 0, tie: 0 };
  for (const ai of CARDS) tally[aiRound("rock", ai)] += 1 / CARDS.length;
  const p = tally.win / (tally.win + tally.loss);
  const memo = new Map<string, number>();
  const f = (mine: number, theirs: number): number => {
    if (theirs === 0) return 1;
    if (mine === 0) return 0;
    const key = `${mine},${theirs}`;
    if (!memo.has(key))
      memo.set(key, p * f(mine, theirs - 1) + (1 - p) * f(mine - 1, theirs));
    return memo.get(key)!;
  };
  return { round: tally, match: f(hearts, hearts) };
}

const PLAYS: Readonly<Record<TableKind, string>> = {
  quick: "quick match (queues, challenges)",
  lobby: "lobby (challenges)",
  ai: "against the AI",
};

/** A roster's name, as Roster Select shows it. */
const rosterName = (tier: Tier) =>
  en_US[`rock-paper-scissors.roster.table.${tier}`] ?? tier;

/** A roster's stakes, as a range. */
function stakeRange(tier: Tier): string {
  const { min, max } = TIER_STAKES[tier];
  return max === null
    ? `${count(min)} chips or more, no limit`
    : `${count(min)} to ${count(max)} chips`;
}

export function figures(): Figures {
  // the payouts, worked out at the village's tables at its stakes
  const village = TIER_STAKES.forest;
  const most = village.max!;
  const won = aiMatch("rock", "scissors", most);
  const lost = aiMatch("rock", "paper", most);
  const aiPays = won / most;
  const quick = quickMatch(village.queue[0]!);
  const challenge = challengeMatch(most);
  const resident = residentMatch("rock", "scissors", most);
  const residentLost = residentMatch("rock", "paper", most);
  const odds = aiMatchWinChance();
  const aiRtp = odds.match * aiPays;
  const pvpRtp = (quick.a + quick.b) / (2 * village.queue[0]!);
  // the largest return where there is a limit: the highest such roster, at its most
  const capped = TIERS.filter((tier) => TIER_STAKES[tier].max !== null);
  const top = capped.reduce((a, b) =>
    TIER_STAKES[b].max! > TIER_STAKES[a].max! ? b : a
  );
  const topMost = TIER_STAKES[top].max!;
  const biggest = Math.max(
    aiMatch("rock", "scissors", topMost, top),
    challengeMatch(topMost, HEARTS_MAX, top).a,
    residentMatch("rock", "scissors", topMost, top),
    quickMatch(TIER_STAKES[top].queue.at(-1)!, top).a
  );
  const unlimited = TIERS.filter((tier) => TIER_STAKES[tier].max === null);
  return {
    limits: [
      mdTable(
        ["Limit", "Value", "In the code"],
        [
          [
            "Stakes, each player, any table",
            "the table's roster's, below",
            "`TIER_STAKES`, rules/tables.ts",
          ],
          [
            "Quick-match hearts",
            QUEUE_HEARTS,
            "`QUEUE_HEARTS`, rules/engine.ts",
          ],
          [
            "Challenge hearts",
            `${HEARTS_MIN} to ${HEARTS_MAX}`,
            "`HEARTS_MIN`, `HEARTS_MAX`, rules/match.ts",
          ],
          [
            "A challenge stands for",
            seconds(CHALLENGE_TTL_MS),
            "`CHALLENGE_TTL_MS`",
          ],
          ["Hearts against the AI", HEARTS_DEFAULT, "`HEARTS_DEFAULT`"],
          ["Time to pick a card", seconds(ROUND_MS), "`ROUND_MS`"],
          [
            "Grace past the deadline",
            seconds(ROUND_GRACE_MS),
            "`ROUND_GRACE_MS`",
          ],
          ["Pause before round 1", seconds(MATCH_INTRO_MS), "`MATCH_INTRO_MS`"],
          [
            "From both picks to the reveal",
            seconds(ROUND_LOCKED_MS),
            "`ROUND_LOCKED_MS`",
          ],
          [
            "Pause after each reveal",
            seconds(ROUND_REVEAL_MS),
            "`ROUND_REVEAL_MS`",
          ],
          [
            "Missed rounds in a row that forfeit",
            AFK_AUTO_PICK_LIMIT,
            "`AFK_AUTO_PICK_LIMIT`",
          ],
          ["The AI picks after", seconds(AI_THINK_MS), "`AI_THINK_MS`"],
        ]
      ),
      mdTable(
        [
          "Roster",
          "Wagers and challenge stakes",
          "In steps of",
          "Quick-match queues",
        ],
        TIERS.map((tier) => [
          rosterName(tier),
          stakeRange(tier),
          count(TIER_STAKES[tier].step),
          `${TIER_STAKES[tier].queue.map(count).join(", ")} chips`,
        ])
      ),
      mdTable(
        ["Table", "Plays", "Skin", "Seats"],
        rockPaperScissorsMeta.tables.map((table) => {
          const kind = kindOf(table.id);
          return [
            `\`${table.id}\``,
            PLAYS[kind],
            table.skin ?? rockPaperScissorsSkins.default.id,
            SEATS_BY_KIND[kind],
          ];
        })
      ),
    ].join("\n\n"),
    payouts: mdTable(
      ["Match", "Outcome", "Gets back (stake included)", "Pays (to 1)"],
      [
        [
          "Quick match",
          "Winner",
          `${count(quick.a)} on a ${count(village.queue[0]!)} stake`,
          quick.a / village.queue[0]! - 1,
        ],
        [
          "Lobby challenge",
          "Winner",
          `${count(challenge.a)} on a ${count(most)} stake`,
          challenge.a / most - 1,
        ],
        ["Quick match or challenge", "Loser", count(quick.b), "—"],
        [
          "Quick match or challenge",
          "Both forfeit in the same round",
          "their own stake",
          "—",
        ],
        [
          "Against the AI",
          "Player wins",
          `${count(won)} on a ${count(most)} wager`,
          aiPays - 1,
        ],
        ["Against the AI", "AI wins", count(lost), "—"],
        [
          "Challenge to the seated AI",
          "Player wins",
          `${count(resident)} on a ${count(most)} stake`,
          resident / most - 1,
        ],
        ["Challenge to the seated AI", "AI wins", count(residentLost), "—"],
        ["Queue spot or challenge left unmatched", "—", "its stake", "—"],
      ]
    ),
    rtp: [
      mdTable(
        ["Chance, against the AI", "Value"],
        [
          ["A round won", percent(odds.round.win, 2)],
          ["A round lost", percent(odds.round.loss, 2)],
          [
            "A round tied (replayed, no heart lost)",
            percent(odds.round.tie, 2),
          ],
          ["The match won", percent(odds.match, 2)],
        ]
      ),
      `Against the AI, at its tables or seated at the others, the RTP is ${percent(aiRtp)}, whatever cards the player picks: the AI's card is uniform, so every pick wins, loses and ties a round alike.`,
      `A match between players returns ${percent(pvpRtp)} of the two stakes to the players: the winner takes both, and the house keeps nothing.`,
      `The largest return in one match where the stakes have a limit: ${count(biggest)} chips, at ${rosterName(top)}. ${unlimited.map(rosterName).join(", ")} has no limit: a win there returns twice whatever is staked, as far as the player's chips go.`,
    ].join("\n\n"),
    levers: leversTable([
      [
        "What a win against the AI pays",
        "`stakes * 2`, `afterStep`, rules/engine.ts",
        `${aiPays - 1} to 1`,
        "0.1 to 1",
        percent(odds.match * (aiPays - 0.1)),
        percent(odds.match * (aiPays + 0.1)),
      ],
      [
        "What the winner between players takes",
        "`pot`, `afterStep`",
        "both stakes",
        "5% of the pot",
        percent(pvpRtp - 0.05),
        "—",
      ],
      [
        "Hearts",
        "`HEARTS_DEFAULT`, `QUEUE_HEARTS`",
        HEARTS_DEFAULT,
        "1 heart",
        percent(aiRtp),
        percent(aiRtp),
      ],
    ]),
  };
}
