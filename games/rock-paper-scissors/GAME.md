# rock-paper-scissors

<!-- Follows docs/templates/GAME.md. The figures blocks are generated from figures.ts by npm run docs:write. -->

## 1. Overview

Bato Bato Pick (the `rock-paper-scissors` game): rock paper scissors (bato, papel, gunting) fought by three creatures
of Philippine folklore, the Tikbalang, the Manananggal and the Aswang, played for hearts. Each player starts with a few, a lost round costs one, and the first to run out loses the match. Players find matches three ways, as in the prototype: a quick-match queue at a set stake, challenges
between players seated in a lobby, or a match against the AI; the AI also sits at the quick-match and lobby tables,
where a challenge to it starts a match at once. Ported from the Rock Paper Scissors prototype (a
standalone pnpm monorepo with accounts, a Postgres ledger and WebSockets); its rules engine came over unchanged, and
its tests with it. The maths are demo values: the game is a fair contest with no house edge (section 5).

## 2. Mechanics

1. **Taking a seat.** A visitor first sees Roster Select, the tables' tiers: Forest & Shadows (the village),
   Deep Waters (the sea), Nightmares & Hexes (a cursed hamlet), Visayan Terrors (the jungle) and Visayan Pantheon (the gods)
   play the same game in five looks, and locking one in opens its table of the same kind. Then
   they see the table's seat page. They click an empty seat and sign up as a guest: "Play as guest" gives them a random name
   and avatar (either can be changed), and "Sign up (guest account)" seats them with it. The name and avatar belong
   to the table, kept while the player is seated; nothing is taken to sit. The game opens once they're seated.
2. **Quick match.** A seated player joins the queue at one of its stakes, putting the stake in at once
   (`chipsCommitted`). When a second player joins the queue at the same stake, the two are paired, earliest first, and
   their match starts. A player can stop waiting and get the stake back. Other players see, on hovering a waiting
   player's seat, the stake they're waiting at.
3. **Challenges,** in the lobbies and at the quick-match table. A seated player clicks another player's seat and
   challenges them at a stake and a number of hearts, putting their stake in (a player waiting in the queue must stop
   first). A waiting player can be challenged: accepting takes them out of the queue and gives its stake back. The other accepts (putting in the same stake, which starts the match), or declines;
   the challenger can withdraw, and a challenge no one answers lapses (in `tick`). A declined, withdrawn or lapsed
   challenge gives its stake back (`chipsPaid`). A player has one challenge out at a time, and once a match starts,
   every other challenge its two players were in lapses, whether it started from a challenge or from the queue.
4. **Against the AI.** The player sits at the AI table, then puts in a wager of their choice, which starts a match. The
   AI picks a card at random (one `rng.int` draw, each card equally likely) a moment into each round, in `tick`, and
   never misses a round. The AI also sits in the last seat of the quick-match and lobby tables (shown as the Dealer):
   challenged like a player, at a stake and hearts of the challenger's choosing, it accepts at once, so the challenge
   starts the match, and it plays as at its own tables, the house matching the stake. It plays any number of
   challengers at once and never leaves its seat.
5. **A round.** Each player picks a fighter before the deadline: the Tikbalang, the Manananggal or the Aswang (bato,
   papel and gunting: the code's rock, paper and scissors). Picks stay hidden: the other player sees only that a card is
   locked in. The Tikbalang beats the Aswang, the Aswang beats the Manananggal, the Manananggal beats the Tikbalang.
   When both have picked, the round resolves a second after the second pick (or at the round's end, deadline plus grace,
   if that comes sooner), so the cards don't turn the instant a player picks; the service's `tick` resolves it. At the
   deadline (plus a short grace, for the network) `tick` picks a random card (one `rng.int` draw) for anyone who hasn't. The loser of the round loses a heart; a tie costs nobody one. The
   cards show for a moment, then the next round opens.
6. **The match ends** when a player has no hearts left: the winner is paid. A player whose card is picked at random too
   many rounds in a row forfeits, even if that round's random card won: they stopped playing. If both forfeit in the
   same round, each gets their stake back.

Several matches run at a table at once. Nobody can leave a running match: a player who walks away keeps losing rounds to
the random card and forfeits. Otherwise a player can leave whenever they like, and any stake waiting in the queue or in a
challenge, theirs or one made to them, goes back to whoever put it in. The service stands up players it has not heard
from, which follows the same rule.

## 3. Bets, limits and tables

Each roster's tables take stakes only within the range Roster Select shows for it, the same for every kind of table:
the village's under 500, Deep Waters' 500 to 1,500, Nightmares & Hexes' 1,500 to 3,000, Visayan Terrors' 3,000 to
6,000, and Visayan Pantheon's 6,000 and up with no limit but the player's chips (the table below). Quick matches are at
the roster's queue stakes and three hearts; challenges (to a player or the seated AI) at any stake within the roster's
range, in its steps, and hearts within the limits, the same for both players; AI matches take any wager within it. A
stake outside the range is refused, saying what the range is. The other four rosters' tables (one of each kind, each in
its roster's skin) otherwise play exactly as the village's, and every match plays to the same clock.

<!-- figures:limits -->

| Limit                               | Value                       | In the code                                |
| ----------------------------------- | --------------------------- | ------------------------------------------ |
| Stakes, each player, any table      | the table's roster's, below | `TIER_STAKES`, rules/tables.ts             |
| Quick-match hearts                  | 3                           | `QUEUE_HEARTS`, rules/engine.ts            |
| Challenge hearts                    | 3 to 5                      | `HEARTS_MIN`, `HEARTS_MAX`, rules/match.ts |
| A challenge stands for              | 30 s                        | `CHALLENGE_TTL_MS`                         |
| Hearts against the AI               | 3                           | `HEARTS_DEFAULT`                           |
| Time to pick a card                 | 10 s                        | `ROUND_MS`                                 |
| Grace past the deadline             | 0.25 s                      | `ROUND_GRACE_MS`                           |
| Pause before round 1                | 1.5 s                       | `MATCH_INTRO_MS`                           |
| From both picks to the reveal       | 1 s                         | `ROUND_LOCKED_MS`                          |
| Pause after each reveal             | 2 s                         | `ROUND_REVEAL_MS`                          |
| Missed rounds in a row that forfeit | 3                           | `AFK_AUTO_PICK_LIMIT`                      |
| The AI picks after                  | 1.2 s                       | `AI_THINK_MS`                              |

| Roster             | Wagers and challenge stakes   | In steps of | Quick-match queues         |
| ------------------ | ----------------------------- | ----------: | -------------------------- |
| Forest & Shadows   | 100 to 400 chips              |         100 | 100, 200, 400 chips        |
| Deep Waters        | 500 to 1,500 chips            |         100 | 500, 1,000, 1,500 chips    |
| Nightmares & Hexes | 1,500 to 3,000 chips          |         100 | 1,500, 2,000, 3,000 chips  |
| Visayan Terrors    | 3,000 to 6,000 chips          |         500 | 3,000, 4,500, 6,000 chips  |
| Visayan Pantheon   | 6,000 chips or more, no limit |         500 | 6,000, 8,000, 10,000 chips |

| Table                                  | Plays                            | Skin             | Seats |
| -------------------------------------- | -------------------------------- | ---------------- | ----: |
| `rock-paper-scissors-quick-1`          | quick match (queues, challenges) | default          |    16 |
| `rock-paper-scissors-lobby-1`          | lobby (challenges)               | default          |     8 |
| `rock-paper-scissors-lobby-2`          | lobby (challenges)               | default          |     8 |
| `rock-paper-scissors-lobby-3`          | lobby (challenges)               | default          |     8 |
| `rock-paper-scissors-ai-1`             | against the AI                   | default          |     1 |
| `rock-paper-scissors-ai-2`             | against the AI                   | default          |     1 |
| `rock-paper-scissors-quick-water-1`    | quick match (queues, challenges) | deep-waters      |    16 |
| `rock-paper-scissors-lobby-water-1`    | lobby (challenges)               | deep-waters      |     8 |
| `rock-paper-scissors-ai-water-1`       | against the AI                   | deep-waters      |     1 |
| `rock-paper-scissors-quick-hex-1`      | quick match (queues, challenges) | nightmares-hexes |    16 |
| `rock-paper-scissors-lobby-hex-1`      | lobby (challenges)               | nightmares-hexes |     8 |
| `rock-paper-scissors-ai-hex-1`         | against the AI                   | nightmares-hexes |     1 |
| `rock-paper-scissors-quick-visayan-1`  | quick match (queues, challenges) | visayan-terrors  |    16 |
| `rock-paper-scissors-lobby-visayan-1`  | lobby (challenges)               | visayan-terrors  |     8 |
| `rock-paper-scissors-ai-visayan-1`     | against the AI                   | visayan-terrors  |     1 |
| `rock-paper-scissors-quick-pantheon-1` | quick match (queues, challenges) | visayan-pantheon |    16 |
| `rock-paper-scissors-lobby-pantheon-1` | lobby (challenges)               | visayan-pantheon |     8 |
| `rock-paper-scissors-ai-pantheon-1`    | against the AI                   | visayan-pantheon |     1 |

<!-- /figures:limits -->

## 4. Payouts

Between players the winner takes both stakes; against the AI (at its tables, or challenged in its seat at the others),
a win pays the wager or stake back twice. Nothing is rounded:
stakes are whole chips and the payouts are whole multiples of them.

<!-- figures:payouts -->

| Match                                  | Outcome                        | Gets back (stake included) | Pays (to 1) |
| -------------------------------------- | ------------------------------ | -------------------------- | ----------: |
| Quick match                            | Winner                         | 200 on a 100 stake         |           1 |
| Lobby challenge                        | Winner                         | 800 on a 400 stake         |           1 |
| Quick match or challenge               | Loser                          | 0                          |           — |
| Quick match or challenge               | Both forfeit in the same round | their own stake            |           — |
| Against the AI                         | Player wins                    | 800 on a 400 wager         |           1 |
| Against the AI                         | AI wins                        | 0                          |           — |
| Challenge to the seated AI             | Player wins                    | 800 on a 400 stake         |           1 |
| Challenge to the seated AI             | AI wins                        | 0                          |           — |
| Queue spot or challenge left unmatched | —                              | its stake                  |           — |

<!-- /figures:payouts -->

## 5. RTP

Worked out by playing the engine: one round against each of the AI's three cards gives the round odds, and the chance of
winning the match follows from them and the hearts (ties are replayed, so only decisive rounds count). Matches played
out through `applyAction` and `tickState` give the payouts. `rules/engine.test.ts` pins the payouts, refunds and the
AI's pick; `rules/match.test.ts` and `rules/cards.test.ts` pin the rules. The forfeit rule is left out: it only takes
effect when a player stops picking.

<!-- figures:rtp -->

| Chance, against the AI                 |  Value |
| -------------------------------------- | -----: |
| A round won                            | 33.33% |
| A round lost                           | 33.33% |
| A round tied (replayed, no heart lost) | 33.33% |
| The match won                          | 50.00% |

Against the AI, at its tables or seated at the others, the RTP is 100.000%, whatever cards the player picks: the AI's card is uniform, so every pick wins, loses and ties a round alike.

A match between players returns 100.000% of the two stakes to the players: the winner takes both, and the house keeps nothing.

The largest return in one match where the stakes have a limit: 12,000 chips, at Visayan Terrors. Visayan Pantheon has no limit: a win there returns twice whatever is staked, as far as the player's chips go.

<!-- /figures:rtp -->

## 6. RTP levers

Against the AI the RTP moves only with what a win pays and with how the AI picks (uniformly now: a biased AI could be
read and beaten). The hearts change how long a match lasts, not its odds. A match between players is zero-sum; only a
cut of the pot would give the house an edge.

<!-- figures:levers -->

| Lever                                 | In the code                                | Now         | Step          | RTP, a step down | RTP, a step up |
| ------------------------------------- | ------------------------------------------ | ----------- | ------------- | ---------------: | -------------: |
| What a win against the AI pays        | `stakes * 2`, `afterStep`, rules/engine.ts | 1 to 1      | 0.1 to 1      |          95.000% |       105.000% |
| What the winner between players takes | `pot`, `afterStep`                         | both stakes | 5% of the pot |          95.000% |              — |
| Hearts                                | `HEARTS_DEFAULT`, `QUEUE_HEARTS`           | 3           | 1 heart       |         100.000% |       100.000% |

<!-- /figures:levers -->
