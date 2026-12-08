# Game name

<!--
The template for each game's document, games/<slug>/GAME.md (docs/DEVELOPMENT.md, section 5). Copy it, keep its
sections in this order and with these headings, and replace every comment with the game's own text: each section needs
text of its own besides its generated blocks. ### subsections are free.

A block between a `figures:<name>` marker comment and its `/figures:<name>` one is generated from the game's code by its
figures.ts: never edit one by hand. `npm run docs:write` rewrites them; `npm run docs:check` (in `npm run check`) fails
when one is stale, missing, or a section is out of place. The figures say what the code does; the prose around them
says why and how to read them, and is updated in the same change as the rules.
-->

## 1. Overview

<!--
What the game is in a few sentences: its genre, the player's goal, what makes it this game. Where it came from (the
prototype it was ported from, if any), and whether its maths are demo values or certified. One player's round or the
shared table's?
-->

## 2. Mechanics

<!--
How a round plays, from sitting down to being paid, step by step: what the player does, what the server decides and
when (it decides everything), every feature (free spins, bonus games, side bets) and how it starts and ends, what
happens on leaving mid-round, and the deadlines that pay a round on its own. Exact enough to rebuild the rules from.
-->

## 3. Bets, limits and tables

<!-- The bet sizes and limits, and the fixed tables with their seats and skins. -->

<!-- figures:limits -->
<!-- /figures:limits -->

## 4. Payouts

<!--
What each bet or symbol pays and how amounts are rounded. Payouts "to one" exclude the returned stake; multipliers say
what they multiply (the line bet, the total bet).
-->

<!-- figures:payouts -->
<!-- /figures:payouts -->

## 5. RTP

<!--
The return to player and how it is worked out: exactly from the rules where it can be, the formula in words, what it
assumes (an optimal or random choice, a bet level), and its parts (base game, features). Also hit frequency, feature
odds and the largest win, where they apply. What the tests pin, and any simulation that cross-checks the figure.
-->

<!-- figures:rtp -->
<!-- /figures:rtp -->

## 6. RTP levers

<!--
The parameters that move the RTP, where each lives in the code, and how far one step of each moves it. These are the
figures before a change of maths: changing any of them is a change of the game's logic, made only when the user asks
(docs/DEVELOPMENT.md, section 5), with this document updated in the same change.
-->

<!-- figures:levers -->
<!-- /figures:levers -->
