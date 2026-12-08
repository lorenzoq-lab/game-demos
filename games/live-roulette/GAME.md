# live-roulette

<!-- Follows docs/templates/GAME.md. The figures blocks are generated from figures.ts by npm run docs:write. -->

## 1. Overview

European roulette (a single zero) with a filmed dealer: the player puts chips on the layout, spins, and watches the
dealer launch the ball and a close-up of the wheel land on the number the server drew. Ported from roulette-demo
(ARCHITECTURE.md, section 13), with its rules and look kept. Each player at a table plays their own rounds at their
own pace: nobody waits for anyone else's spin. The payouts are the standard European ones.

## 2. Mechanics

1. **Sit:** the player takes a free seat. Their round starts with an empty layout.
2. **Bet:** each chip is one `bet` action, one of the chip values on one spot of the layout, taken from the balance at
   once (`chipsCommitted`). The layout offers every standard bet: inside (straight up, split, street, trio, corner,
   first four, six line) and outside (columns, dozens, red or black, odd or even, low or high). Until the spin, chips
   come back with `unbet` (a spot's last chip), `undo` (the last chip placed) or `clear` (all of them), each refunded
   (`chipsPaid`). `rebet` puts the last round's bets back on an empty layout in one action.
3. **Spin:** `spin` needs chips on the layout. The server draws the pocket at once (one `rng.int` draw over the
   pockets), moves the bets into the spin and opens the player's next round, but pays nothing yet.
4. **Settle:** the panel plays the dealer and the wheel close-up for the drawn number, then sends `settle` as the ball
   lands, and the round is paid: each winning bet gets its stake back plus its payout (`chipsPaid`), losing bets are
   kept. Zero loses every outside bet. If the panel never settles (a closed tab, footage that fails to arrive), the
   service pays the spin at the deadline in section 3; a reload during a spin settles it at once.
5. **Leave:** refused while a spin is unpaid; chips still on the layout go back to the player.

The service decides everything; the panel only chooses which dealer and wheel clips show the server's number.

## 3. Bets, limits and tables

Chips go down one value at a time, on any spot, up to the round's ceiling. The tables play the same rules and differ
only in their skin.

<!-- figures:limits -->

| Limit                               | Value           | In the code                    |
| ----------------------------------- | --------------- | ------------------------------ |
| Chip values                         | 5, 25, 100, 500 | `CHIP_VALUES`, rules/engine.ts |
| Most chips on the layout in a round | 10,000          | `MAX_STAKE`                    |
| Seats per table                     | 6               | `SEATS`                        |
| A spin is paid at the latest after  | 30 s            | `SETTLE_BY_MS`                 |
| Results kept in the history         | 12              | `HISTORY_LENGTH`               |

| Table             | Skin     | Seats |
| ----------------- | -------- | ----: |
| `live-roulette-1` | default  |     6 |
| `live-roulette-2` | burgundy |     6 |

<!-- /figures:limits -->

## 4. Payouts

Payouts are "to one": a winning chip gets its stake back plus the payout times its stake. All amounts are whole chips,
so nothing is rounded. A chip on a spot that covers the winning number wins, however many other spots share the
number.

<!-- figures:payouts -->

| Bet                  | Spots on the layout | Numbers covered | Pays (to 1) |
| -------------------- | ------------------: | --------------: | ----------: |
| Straight up          |                  37 |               1 |          35 |
| Split                |                  60 |               2 |          17 |
| Street               |                  12 |               3 |          11 |
| Trio (0-1-2, 0-2-3)  |                   2 |               3 |          11 |
| Corner               |                  22 |               4 |           8 |
| First four (0-1-2-3) |                   1 |               4 |           8 |
| Six line             |                  11 |               6 |           5 |
| Column               |                   3 |              12 |           2 |
| Dozen                |                   3 |              12 |           2 |
| Red                  |                   1 |              18 |           1 |
| Black                |                   1 |              18 |           1 |
| Odd                  |                   1 |              18 |           1 |
| Even                 |                   1 |              18 |           1 |
| Low (1-18)           |                   1 |              18 |           1 |
| High (19-36)         |                   1 |              18 |           1 |

<!-- /figures:payouts -->

## 5. RTP

Worked out from the rules themselves: one chip on each spot of the layout, settled by `settle` in `rules/wheel.ts` on
every pocket, each equally likely (one draw of the service's RNG). With P pockets, a bet on n numbers that pays
P − 1 chips back for every n staked returns (P − 1) / P of its stake: the zero is the house edge. Bets are independent
of one another, so when every kind returns the same, any mix does too. `rules/wheel.test.ts` pins the layout and the
payouts.

<!-- figures:rtp -->

| Bet                  | Wins on  | Chance of a win |     RTP | House edge |
| -------------------- | -------- | --------------: | ------: | ---------: |
| Straight up          | 1 of 37  |           2.70% | 97.297% |     2.703% |
| Split                | 2 of 37  |           5.41% | 97.297% |     2.703% |
| Street               | 3 of 37  |           8.11% | 97.297% |     2.703% |
| Trio (0-1-2, 0-2-3)  | 3 of 37  |           8.11% | 97.297% |     2.703% |
| Corner               | 4 of 37  |          10.81% | 97.297% |     2.703% |
| First four (0-1-2-3) | 4 of 37  |          10.81% | 97.297% |     2.703% |
| Six line             | 6 of 37  |          16.22% | 97.297% |     2.703% |
| Column               | 12 of 37 |          32.43% | 97.297% |     2.703% |
| Dozen                | 12 of 37 |          32.43% | 97.297% |     2.703% |
| Red                  | 18 of 37 |          48.65% | 97.297% |     2.703% |
| Black                | 18 of 37 |          48.65% | 97.297% |     2.703% |
| Odd                  | 18 of 37 |          48.65% | 97.297% |     2.703% |
| Even                 | 18 of 37 |          48.65% | 97.297% |     2.703% |
| Low (1-18)           | 18 of 37 |          48.65% | 97.297% |     2.703% |
| High (19-36)         | 18 of 37 |          48.65% | 97.297% |     2.703% |

Every bet returns 97.297%, so the game's RTP is 97.297% whatever the mix of bets.

The largest return in one round: 360,000 chips (10,000 on one number, paid 35 to 1 plus the stake).

<!-- /figures:rtp -->

## 6. RTP levers

Roulette has few levers, and each is a change of rules: what a bet pays, how many zeros the wheel has, and what an
even-money bet gets back when zero comes up. A payout row shows that bet's own RTP; the chip values, the ceiling and the
seats change nothing in the RTP.

<!-- figures:levers -->

| Lever                                                         | In the code                                                                                  | Now            | Step                   | RTP, a step down | RTP, a step up |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------- | ---------------------- | ---------------: | -------------: |
| Straight up: what it pays                                     | `PAYS["straight"]`                                                                           | 35 to 1        | 1 to 1                 |          94.595% |       100.000% |
| Split: what it pays                                           | `PAYS["split"]`                                                                              | 17 to 1        | 1 to 1                 |          91.892% |       102.703% |
| Street, Trio (0-1-2, 0-2-3): what it pays                     | `PAYS["street"]`, `PAYS["trio"]`                                                             | 11 to 1        | 1 to 1                 |          89.189% |       105.405% |
| Corner, First four (0-1-2-3): what it pays                    | `PAYS["corner"]`, `PAYS["first-four"]`                                                       | 8 to 1         | 1 to 1                 |          86.486% |       108.108% |
| Six line: what it pays                                        | `PAYS["six-line"]`                                                                           | 5 to 1         | 1 to 1                 |          81.081% |       113.514% |
| Column, Dozen: what it pays                                   | `PAYS["column"]`, `PAYS["dozen"]`                                                            | 2 to 1         | 1 to 1                 |          64.865% |       129.730% |
| Red, Black, Odd, Even, Low (1-18), High (19-36): what it pays | `PAYS["red"]`, `PAYS["black"]`, `PAYS["odd"]`, `PAYS["even"]`, `PAYS["low"]`, `PAYS["high"]` | 1 to 1         | 1 to 1                 |          48.649% |       145.946% |
| Zeros on the wheel (every bet)                                | `WHEEL_ORDER`                                                                                | 1 (37 pockets) | 1 zero                 |                — |        94.737% |
| Even-money bets when zero comes up                            | `settle`                                                                                     | lose           | half back (la partage) |                — |        98.649% |

<!-- /figures:levers -->
