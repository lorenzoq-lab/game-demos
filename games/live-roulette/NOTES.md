# live-roulette: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## From roulette-demo

Moved over from roulette-demo in phase 4, at `/live-roulette/`, with two tables: `live-roulette-1` in the default
green and gold, `live-roulette-2` in the `burgundy` skin. It keeps its own engine, separate from VCW's `roulette`; its
id, package and path don't collide with it. Its rules, payouts, RTP and the RTP's levers are in its document,
[GAME.md](GAME.md).

| From roulette-demo                                           | Becomes                                                                                                                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser engine (`engine.ts`)                                 | `rules/wheel.ts` (pockets, bet spots, payouts) and `rules/engine.ts`, pure and tested with Vitest; `server/def.ts`, the `GameDef`. The server's RNG draws the number |
| Single-player screen                                         | The panel in `web/` (`LiveRoulettePanel.tsx`) at fixed tables of six seats, each player playing their own rounds                                                     |
| Dealer and wheel clip choice (`dealerLibrary`, `shuffleBag`) | Stays in the browser (`web/stage/`), choosing clips for the server's result                                                                                          |
| Radix, `@fontsource`, lucide, oxlint/oxfmt                   | Plain elements, a few inline icons (`web/Icon.tsx`), Cinzel through `next/font`, ESLint/Prettier. No component library was needed                                    |
| Loose S3 files under `NEXT_PUBLIC_MEDIA_URL`                 | 74 asset keys in `assets/keys.ts`, delivered under `/live-roulette/<version>/`, video streamed through `assets.url()`                                                |
| Python/ffmpeg dealer clip tools in Docker                    | Their outputs, as generated sources in `generated.dvc`; the tools stay in roulette-demo until they move to `dvc.yaml` ("Left to do")                                 |
| Colours written in the components                            | 28 colour slots in the skins (ARCHITECTURE.md, section 15)                                                                                                           |
| Amplify hosting                                              | The game-demos service                                                                                                                                               |

- **Each player's own rounds:** a table seats six, but nobody waits for anyone: each seated player bets and spins at
  their own pace (owner's choice, phase 4). The state keeps a round per player, and `view` sends each player only
  their own bets, spin and history, with the seat count.
- **One chip, one action:** VCW's `ActionRequest` carries only `type`, `seat`, `amount` and `spot` (Zod drops any other
  field), so a whole layout of bets can't go in one request. Each chip is a `bet` with a spot and an amount, debited
  through `chipsCommitted`; `unbet`, `undo` and `clear` hand chips back through `chipsPaid`; `rebet` puts the last
  round's bets back on an empty layout in one action. A round's stake is capped at 10,000.
- **Spin, then settle:** `spin` draws the number (`rng.int(37)`), moves the bets into the spin and opens the next round,
  but pays nothing yet. The panel plays the dealer and the wheel, then sends `settle` as the ball lands, and the balance
  changes then, not before. A spin nobody settles (a closed tab) is paid by `tick` after 30 s; a reload during a spin
  settles at once. `leave` is refused while a spin is unpaid, and hands back chips still on the layout. The table's
  `ref` names the round last paid (`live-roulette-1#<round>`).
- **Media:** the keys are the dealer manifest, 17 dealer clips in WebM and MP4, a close-up of the wheel for each
  pocket (`wheel/0.webm` to `wheel/36.webm`, WebM only) and two music tracks (`MUSIC`, preloaded). The panel reads
  the manifest with `bytes()`, picks WebM or MP4 by what the browser can play, and streams with `url()`. Sources:
  `assets/src/` (the raw dealer footage, the wheel close-ups and the music: 56 files, 189 MB) in `src.dvc`;
  `assets/generated/dealer/` (the processed clips and their manifest: 35 files, 27 MB) in `generated.dvc`. A test
  checks the keys against the dealer manifest where it has been pulled, and is skipped where it hasn't.
- **When the footage fails:** a spin whose dealer clip or close-up fails is still settled, and its result shown,
  and betting opens again. The keyboard shortcuts take keys pressed in the panel or on the bare page only, never in
  a field or on a control elsewhere. A refused seat shows its reason in the seat gate.

## What has run

`npm run check` (the engine, the `GameDef`, the geometry, the keys and the panel in jsdom), and both tables in the
browser at 1440×900: the seat, chips on the filmed table, a winning and a losing spin with the dealer and the wheel
close-up, the payout at the ball's landing, rebet, the board view, the keyboard shortcuts, leaving with chips down, and
the burgundy skin; no console errors and no media misses. Not tried: a phone or touch screen, Safari, and two players at
one table.

## Left to do

- Move roulette-demo's dealer clip tools (the Python/ffmpeg analysis and processing, and its dealer-clips skill)
  into `games/live-roulette/dvc.yaml`, so the processed clips and their manifest are built from `src/` instead of
  kept as generated sources.
- Try it on a phone and with touch, in Safari (the wheel close-ups are WebM only), and with two players at a table.
- A `settle` lost on the way leaves the spin unpaid until a reload (or `tick`'s timeout) and the next spin refused:
  ask again while the views still show it unpaid, as sprint-royale does (its NOTES.md).
