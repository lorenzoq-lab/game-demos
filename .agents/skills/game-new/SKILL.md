---
name: game-new
description: Add a game to game-demos, either written fresh or ported from an existing prototype, as a plugin in VCW's shape with its rules, GameDef, panel, metadata, tables, skins, wording, asset keys and tests. Use when the user asks to add, create, port or move over a game.
---

# Add a game

Rules: `AGENTS.md` and `docs/DEVELOPMENT.md`. The contract: `docs/ARCHITECTURE.md` sections 4 and 5. Worked examples:
`hello` (the smallest), `live-roulette` and `sprint-royale` (each with its `NOTES.md`).

## 1. Before writing anything

1. The scope must name the new slug (`new:<slug>` in `game-scope`). The slug is lowercase-kebab, unique, and not
   reserved: never `api`, `world`, `media` or anything starting with `_`.
2. For a port, read the whole source project: its rules and maths, its UI, its assets, its tests. Write down what it
   does that this repository doesn't allow (client-side outcomes, real money, decimal chips, its own sockets, files
   outside asset keys, colours outside skins) and ask the user how to settle each one that changes what a player sees.
   Ports keep the logic and the look; everything else is a deviation.
3. Look for framework needs: a new media type, a new `PanelProps` field, a new route under the game, a library. Each
   is a `game-change-request`, approved before the work that depends on it, and its own PR (or commit) that lands
   before the game's.
4. Write the plan: the folders below, what comes from the source, and the open questions.

## 2. The game folder

Start with `npm run new:game -- <slug>`, then `npm install`. It copies the sample game named in `catalog/template.ts`
under the new slug, without its asset files, adds the game's lines to the catalog (section 3), formats it and fills its
`GAME.md`'s figures: a working game that passes `npm run check`, with the sample's rules, panel, wording and skins.
Then make each part the new game's, in this order, each with its tests before the next starts.

1. `package.json` (`@casino/game-<slug>`, exact versions, only the workspace packages already used by the other games)
   and `tsconfig.json`: the scaffold's, unchanged unless the game needs more.
2. `rules/`: a pure engine (state, actions, apply, view), with Vitest tests of the maths and of every action. Chips
   move only through `chipsCommitted` and `chipsPaid` events. Randomness comes from the RNG passed in. A test RNG that
   plays a script makes features testable.
3. `server/def.ts`: the `GameDef` (`create`, `parse`, `apply`, `tick`, `view`, `seatOf`, `players`, `deadline`, `ref`,
   `summary`). `parse` checks every field of an action and refuses what doesn't fit, since any client can send
   anything; only `type`, `seat`, `amount` and `spot` reach it. Copy the shape of another game's `parse`.
4. `index.ts`: the plugin `{ id, kind, def }`.
5. `i18n/en_US.ts`: every string, keys starting `<slug>.`.
6. `skins/`: `default.ts`, plus `skins.ts` with the list and its colour slots. All colours go here.
7. `assets/keys.ts` and `assets/assets.ts` (its keys, pin and preload list), with a keys test (`game-assets`); the
   scaffold has none.
8. `web/`: the panel on `PanelProps`, with a jsdom test that it sits, renders and sends the right actions.
9. `meta.ts` (title and summary keys, mode, order, fixed tables with ids starting with the slug) and `thumbnail.svg`.
10. `GAME.md` (the scaffold's follows `docs/templates/GAME.md`) and `figures.ts` (`export function figures()`), which works out its
    blocks from the game's code: the limits and tables, the payouts, the RTP and the levers that move it. Work the RTP
    out exactly where the rules allow, by calling the engine's own functions (as `live-roulette/figures.ts` does);
    where it needs maths of its own (`sprint-royale/rules/rtp.ts`), hold that to the engine with a seeded
    simulation test. `npm run docs:write` fills the blocks; write the prose of every section. A port's RTP is the
    source's, whatever it is: report it, don't tune it.

## 3. Wiring it in

These are the scope's allowed edits outside the game folder (`docs/DEVELOPMENT.md` section 2); `new:game` makes them,
and the game's `assets` joins its entry in `catalog/index.ts` once it has asset keys:

1. `catalog/index.ts`: the game's imports and entry. `catalog/cards.ts`: its thumbnail. `catalog/panels.ts`: its
   panel's loader. `catalog/package.json`: its workspace dependency. The game's pages need no files: `/<slug>` and
   `/<slug>/t/<tableId>` are the web app's dynamic routes.
2. `npm install` to link the workspace; the lockfile should gain only the workspace lines.

## 4. Assets

Sources go in DVC, never git (`game-assets`): copy them into `games/<slug>/assets/src/` and run `assets:add`, which
records them on this machine, then `assets:push`, which adds them to the team's drive, before the branch is pushed.

## 5. Checking and writing down

1. `npm run check` passes; `npm run seams:check`, `npm run docs:check` and `npm run validate:env` are part of it.
2. `game-verify`: the hub card, joining, a full round, each feature, in development and in a production build.
3. Write the game's `NOTES.md` (the scaffold starts one), like live-roulette's and sprint-royale's: what changed from the source and why, the
   deviations, the sources, what has run and what hasn't, and what is left to do.
4. Run the end of `game-scope` and hand off. Don't commit unless asked.
