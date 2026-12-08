# hello

<!-- Follows docs/templates/GAME.md. The figures blocks are generated from figures.ts by npm run docs:write. -->

## 1. Overview

hello is the framework's sample game: a die roll at a shared table, written to exercise every part of the plugin
contract (seats, bets, a timed round, payouts, skins, wording, asset keys) in as little code as possible. It is not a
prototype from another project, and its maths are not meant to be a casino game's (section 5 gives its RTP).

## 2. Mechanics

1. A player takes a free seat at the table.
2. In the betting phase each seated player may place one bet a round, on **High** or **Low** (the faces each covers
   are in section 4). The stake is taken from the balance at once (`chipsCommitted`).
3. The round's first bet starts the betting clock. When it runs out, the service's `tick` rolls the die (one
   `rng.int` draw, each face equally likely), pays the winning bets (`chipsPaid`), and shows the result.
4. After the result has shown, the next round opens for betting. A round with no bets never closes.

Every player at the table shares the round and its roll. A player can't leave while their bet is in play; the bet is
settled with the roll.

## 3. Bets, limits and tables

One bet a round per player, of any whole number of chips between the limits. Every table plays the same rules; they
differ only in their skin.

<!-- figures:limits -->

| Limit                                              | Value                            | In the code                           |
| -------------------------------------------------- | -------------------------------- | ------------------------------------- |
| Bet                                                | 10 to 500 chips, one bet a round | `MIN_BET`, `MAX_BET`, rules/engine.ts |
| Betting stays open after the round's first bet for | 8 s                              | `BETTING_MS`                          |
| The result shows for                               | 4 s                              | `RESULT_MS`                           |

| Table     | Skin    | Seats |
| --------- | ------- | ----: |
| `hello-1` | default |     4 |
| `hello-2` | night   |     4 |

<!-- /figures:limits -->

## 4. Payouts

A winning bet is paid its stake back plus its payout; a losing bet's stake is kept. Nothing is rounded: bets are whole
chips and the payout is a whole multiple of the stake.

<!-- figures:payouts -->

| Bet        | Wins on | Pays (to 1) |
| ---------- | ------- | ----------: |
| High (4-6) | 4, 5, 6 |           1 |
| Low (1-3)  | 1, 2, 3 |           1 |

<!-- /figures:payouts -->

## 5. RTP

Worked out by playing the engine: a bet on each spot, rolled on every face of the die through `tickState`, and the
returns averaged over the faces, each equally likely. `rules/engine.test.ts` pins which faces win and what they pay.

<!-- figures:rtp -->

| Bet        | Chance of a win |      RTP | House edge |
| ---------- | --------------: | -------: | ---------: |
| High (4-6) |          50.00% | 100.000% |     0.000% |
| Low (1-3)  |          50.00% | 100.000% |     0.000% |

Both bets return 100.000%: the game's RTP is 100.000% whatever the player picks.

The largest return in one round: 1,000 chips.

<!-- /figures:rtp -->

## 6. RTP levers

The two levers are what a winning bet pays and how many faces it wins on; the limits, the clock and the seats change
nothing in the RTP. A house edge would come from a lower payout, or from a face that pays neither bet.

<!-- figures:levers -->

| Lever                   | In the code                   | Now    | Step     | RTP, a step down | RTP, a step up |
| ----------------------- | ----------------------------- | ------ | -------- | ---------------: | -------------: |
| What a winning bet pays | `bet.amount * 2`, `tickState` | 1 to 1 | 0.1 to 1 |          95.000% |       105.000% |
| Faces each bet wins on  | `wins`, rules/engine.ts       | 3 of 6 | 1 face   |          66.667% |       133.333% |

<!-- /figures:levers -->
