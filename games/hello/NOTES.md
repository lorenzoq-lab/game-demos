# hello: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## Where it comes from

Written here as the framework's sample game (its [GAME.md](GAME.md), section 1), not ported, so it has no deviations.
Two tables: `hello-1` in the default felt green, `hello-2` in the `night` skin, which swaps in its own felt. It is
dev-only (`devOnly` on its catalog line): a production run leaves it off the hub and its pages answer 404.

## What has run

`npm run check` (the engine, the `GameDef`, the panel in jsdom), and both tables in the browser on a desktop in
development, each with its felt, after the move to keys (2026-12-08). Dev-only (2026-12-08): on the hub and playable in development; in a
production build, missing from the hub and the table list, its pages 404, and `GAMES_ENABLED=hello` refused.

## Left to do

Nothing.
