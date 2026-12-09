# sprint-royale

<!-- Follows docs/templates/GAME.md. The figures blocks are generated from figures.ts by npm run docs:write. -->

## 1. Overview

A sports-themed video slot: five reels, three rows and three fixed paylines, with a Wild, Free Spins started by
Scatters (with retriggers) and the Sprint Finish, a pick-the-flags bonus started by Bonus symbols. Ported from
slots-demo ([NOTES.md](NOTES.md)) with its maths, look and wording kept; one chip is one cent of its credits.
Each player at a table has a machine of their own.

**The maths are slots-demo's temporary demo values, not a casino game's** (`rules/config.ts` says so): as they stand
the game returns a small fraction of what is staked, far below a casino slot (section 5 gives the figure). They stay as
ported until the owner asks for a change of maths; section 6 prices each lever.

## 2. Mechanics

1. **Sit:** the panel takes a free machine as it opens.
2. **Spin:** a paid spin takes the Total Bet (`chipsCommitted`) and draws the whole grid at once: one independent
   weighted draw per cell (`rng.int` over the weights' sum), reel by reel, top to bottom. The outcome is worked out
   then; it is paid when the panel's reels stop and it sends `settle` (`chipsPaid`), or by the service at the deadline
   in section 3.
3. **Line wins:** each payline (the top, middle and bottom rows) pays its best award: the longest run from the leftmost
   reel of one paying symbol, Wild standing in for any of them, or Wild's own run when that pays more. Runs of three or
   more pay (section 4). Scatter and Bonus never pay on a line. Line wins on the paylines add up.
4. **Free Spins:** enough Scatters anywhere on the grid (section 4) award Free Spins at the triggering spin's Total
   Bet, locked. Free Spins cost nothing and play by the same rules; enough Scatters during them add more, until the
   feature has awarded its cap in all (section 4). At the cap, Scatters add none (or only what is left under it) and
   the spin shows its line wins instead. A summary closes the feature (`continue`).
5. **Sprint Finish:** enough Bonus symbols anywhere on the grid queue a Sprint Finish, its flags shuffled on the server
   when the spin is paid. It opens once nothing else is in play (after the Free Spins, if any); each `pick` reveals
   one flag, paid at once; after the last pick, `continue` closes it. A spin can start both features.
6. **Leave:** pays everything still owed (an unpaid spin, the Free Spins left, the flags not picked, taking the first
   free flags), so a player who goes away loses nothing.

A win of the Big Win multiple or more (section 3) shows as a Big Win: presentation only, the payout is the same.

## 3. Bets, limits and tables

The Total Bet steps through the levels below; past the top level it steps by the gap between the top two. It is split
evenly across the paylines: the Line Bet. The tables play the same rules.

<!-- figures:limits -->

| Limit                                          | Value                                      | In the code                        |
| ---------------------------------------------- | ------------------------------------------ | ---------------------------------- |
| Total Bet levels (chips)                       | 100, 200, 500, 1,000, 2,000, 5,000, 10,000 | `RULES.betLevels`, rules/config.ts |
| Total Bet a new machine starts at              | 200                                        | `RULES.initialBet`                 |
| Smallest Total Bet                             | 100                                        | `RULES.minimumBet`                 |
| Largest Total Bet                              | 180,143,985,094,819                        | `RULES.maximumBet`                 |
| Paylines (each plays a third of the Total Bet) | top, middle, bottom                        | `PAYLINES`                         |
| A win shows as a Big Win from                  | 10 × the Total Bet                         | `RULES.bigWinBetMultiple`          |
| Machines per table                             | 6                                          | `SEATS`, rules/engine.ts           |
| A spin is paid at the latest after             | 30 s                                       | `SETTLE_BY_MS`                     |

| Table             | Skin    | Seats |
| ----------------- | ------- | ----: |
| `sprint-royale-1` | default |     6 |
| `sprint-royale-2` | default |     6 |

<!-- /figures:limits -->

## 4. Payouts

Line awards are multiples of the Line Bet, and each line's award is rounded once to whole chips (the Line Bet itself
is never rounded). Sprint Finish flags are multiples of the Line Bet too, rounded the same way.

<!-- figures:payouts -->

| Symbol        | Tier | 3 in a row | 4 in a row | 5 in a row |
| ------------- | ---- | ---------: | ---------: | ---------: |
| Gold Trophy   | high |        2 × |        5 × |       10 × |
| Stopwatch     | high |      1.5 × |        4 × |        8 × |
| Gold Medal    | mid  |        1 × |        3 × |        6 × |
| Running Shoes | mid  |        1 × |        2 × |        5 × |
| Water Bottle  | low  |      0.5 × |        1 × |        3 × |
| Running Bib   | low  |      0.5 × |        1 × |        3 × |
| Running Cap   | low  |      0.5 × |        1 × |        2 × |
| Energy Drink  | low  |      0.5 × |        1 × |        2 × |
| Wild          | wild |        5 × |       15 × |       50 × |

Multiples of the Line Bet. In chips at the opening Total Bet of 200 (a Line Bet of 66.67, each award rounded once):

| Symbol        | 3 in a row | 4 in a row | 5 in a row |
| ------------- | ---------: | ---------: | ---------: |
| Gold Trophy   |        133 |        333 |        667 |
| Stopwatch     |        100 |        267 |        533 |
| Gold Medal    |         67 |        200 |        400 |
| Running Shoes |         67 |        133 |        333 |
| Water Bottle  |         33 |         67 |        200 |
| Running Bib   |         33 |         67 |        200 |
| Running Cap   |         33 |         67 |        133 |
| Energy Drink  |         33 |         67 |        133 |
| Wild          |        333 |      1,000 |      3,333 |

| Feature       | Starts on                  | Awards                                                                         |
| ------------- | -------------------------- | ------------------------------------------------------------------------------ |
| Free Spins    | 3 or more Scatter anywhere | 10 spins at the locked Total Bet; 3 or more during them add 5, up to 50 in all |
| Sprint Finish | 3 or more Bonus anywhere   | 3 picks of 5 hidden flags worth 1, 2, 3, 4, 5 × the Line Bet                   |

<!-- /figures:payouts -->

## 5. RTP

Worked out exactly in `rules/rtp.ts`, with no sampling. Every cell is an independent weighted draw, so:

- a payline's award depends only on its own cells, enumerated over every symbol until no run can grow;
- the features start on counts over the whole grid (binomial), and expectations add whatever the overlap;
- a feature awards F Free Spins, each retrigger (chance q a spin) adds R, and no feature awards more than the cap C in
  all, so the Free Spins it plays on average are worked out over every number of retriggers (without the cap, F / (1 −
  R·q)); each is worth a paid spin's line wins and Sprint Finish chance at the locked bet;
- each picked flag is equally likely to be any reward, so a Sprint Finish is worth picks / flags × the rewards' sum.

The RTP depends a little on the Total Bet, through the rounding of each award. `rules/rtp.test.ts` holds the line
evaluation to `slots.ts`'s on every possible payline, and the whole return and both features' trigger rates to seeded
spins played through the engine (each paid spin and everything it starts, within four standard errors).

<!-- figures:rtp -->

| Total Bet       | Line wins | Sprint Finish | Free Spins |    RTP |
| --------------- | --------: | ------------: | ---------: | -----: |
| 100             |    2.999% |        1.085% |     0.150% | 4.234% |
| 200             |    2.975% |        1.085% |     0.150% | 4.210% |
| 500             |    2.980% |        1.085% |     0.150% | 4.215% |
| 1,000           |    2.985% |        1.085% |     0.150% | 4.220% |
| 2,000           |    2.982% |        1.085% |     0.150% | 4.217% |
| 5,000           |    2.983% |        1.085% |     0.150% | 4.218% |
| 10,000          |    2.983% |        1.085% |     0.150% | 4.218% |
| before rounding |    2.983% |        1.085% |     0.150% | 4.218% |

| Figure                                    | Value              |
| ----------------------------------------- | ------------------ |
| A spin pays at least one line             | 10.29%             |
| Free Spins start (or retrigger) on a spin | 1 in 276           |
| Sprint Finish starts on a spin            | 1 in 276           |
| Free Spins a feature plays, on average    | 10.184             |
| A Sprint Finish is worth, on average      | 3 × the Total Bet  |
| Largest line win on one spin              | 50 × the Total Bet |
| Largest Sprint Finish                     | 4 × the Total Bet  |

| Symbol        | Weight | Chance per cell |
| ------------- | -----: | --------------: |
| Gold Trophy   |      5 |           5.32% |
| Stopwatch     |      7 |           7.45% |
| Gold Medal    |      8 |           8.51% |
| Running Shoes |     10 |          10.64% |
| Water Bottle  |     14 |          14.89% |
| Running Bib   |     14 |          14.89% |
| Running Cap   |     15 |          15.96% |
| Energy Drink  |     13 |          13.83% |
| Wild          |      4 |           4.26% |
| Scatter       |      2 |           2.13% |
| Bonus         |      2 |           2.13% |

<!-- /figures:rtp -->

## 6. RTP levers

Every lever lives in `rules/config.ts`. The weights move the RTP through the whole grid: raising one symbol's weight
also makes every other symbol rarer, which is why most steps up lower the RTP. Sprint Finish is a large part of today's
return (section 5), so the Bonus weight and the symbols needed to start it move the RTP most. The figures are before
rounding.

<!-- figures:levers -->

The RTP before rounding is 4.218%; each row changes one lever and keeps the rest.

| Lever                                                                      | In the code                      | Now             | Step       | RTP, a step down | RTP, a step up |
| -------------------------------------------------------------------------- | -------------------------------- | --------------- | ---------- | ---------------: | -------------: |
| Gold Trophy: its weight                                                    | `SYMBOL_WEIGHTS["trophy"]`       | 5               | 1          |           4.300% |         4.157% |
| Stopwatch: its weight                                                      | `SYMBOL_WEIGHTS["stopwatch"]`    | 7               | 1          |           4.284% |         4.171% |
| Gold Medal: its weight                                                     | `SYMBOL_WEIGHTS["medal"]`        | 8               | 1          |           4.296% |         4.157% |
| Running Shoes: its weight                                                  | `SYMBOL_WEIGHTS["shoes"]`        | 10              | 1          |           4.276% |         4.176% |
| Water Bottle: its weight                                                   | `SYMBOL_WEIGHTS["bottle"]`       | 14              | 1          |           4.280% |         4.169% |
| Running Bib: its weight                                                    | `SYMBOL_WEIGHTS["bib"]`          | 14              | 1          |           4.280% |         4.169% |
| Running Cap: its weight                                                    | `SYMBOL_WEIGHTS["cap"]`          | 15              | 1          |           4.275% |         4.173% |
| Energy Drink: its weight                                                   | `SYMBOL_WEIGHTS["energy-drink"]` | 13              | 1          |           4.297% |         4.151% |
| Wild: its weight                                                           | `SYMBOL_WEIGHTS["wild"]`         | 4               | 1          |           3.730% |         4.768% |
| Scatter: its weight                                                        | `SYMBOL_WEIGHTS["scatter"]`      | 2               | 1          |           4.230% |         4.383% |
| Bonus: its weight                                                          | `SYMBOL_WEIGHTS["bonus"]`        | 2               | 1          |           3.367% |         6.332% |
| Pay table, high tier (Gold Trophy, Stopwatch)                              | `PAYTABLE`                       | as in section 4 | × 1.1      |           4.174% |         4.267% |
| Pay table, mid tier (Gold Medal, Running Shoes)                            | `PAYTABLE`                       | as in section 4 | × 1.1      |           4.157% |         4.286% |
| Pay table, low tier (Water Bottle, Running Bib, Running Cap, Energy Drink) | `PAYTABLE`                       | as in section 4 | × 1.1      |           4.047% |         4.407% |
| Pay table, wild tier (Wild)                                                | `PAYTABLE`                       | as in section 4 | × 1.1      |           4.215% |         4.222% |
| Pay table, every line award                                                | `PAYTABLE`                       | as in section 4 | × 1.1      |           3.937% |         4.527% |
| Free Spins a feature awards                                                | `RULES.freeSpinCount`            | 10              | 1          |           4.203% |         4.233% |
| Free Spins a retrigger adds                                                | `RULES.freeSpinRetriggerCount`   | 5               | 1          |           4.218% |         4.219% |
| Free Spins one feature can award in all                                    | `RULES.maxFreeSpinsPerFeature`   | 50              | 5          |           4.218% |         4.218% |
| Scatters that start Free Spins                                             | `RULES.scatterSymbols`           | 3               | 1          |           6.074% |         4.078% |
| Bonus symbols that start Sprint Finish                                     | `RULES.bonusSymbols`             | 3               | 1          |          15.397% |         3.165% |
| Flags picked in Sprint Finish                                              | `BONUS.selections`               | 3               | 1          |           3.843% |         4.593% |
| Every Sprint Finish flag                                                   | `BONUS.rewards`                  | 1, 2, 3, 4, 5   | 1 Line Bet |           3.843% |         4.593% |

<!-- /figures:levers -->
