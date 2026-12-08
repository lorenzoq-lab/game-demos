---
name: game-change
description: Change an existing game in game-demos that is in the session's game scope, such as its rules, panel, skins, wording, tables or tests, without touching the framework or adding dependencies. Use for fixes, tuning, new features, restyling and iteration on a game's folder under games/.
---

# Change a game

Rules: `AGENTS.md` and `docs/DEVELOPMENT.md`. The game's layout: `docs/ARCHITECTURE.md` section 4.

## 1. Before changing anything

1. The game must be in scope (`game-scope`). If it isn't, stop and ask.
2. Read the game's document (`games/<slug>/GAME.md`), its section in `docs/ARCHITECTURE.md`, its items in
   `docs/TODO.md`, and the folders you will touch, with their tests.
3. Sort the request:
   - **Rules or maths** (odds, pay tables, limits, flow): `rules/` and `server/`. Only when the user asked for it.
   - **Look** (layout, art, animation, colours, sound): `web/`, `skins/`, asset keys. Leaves `rules/` alone.
   - **Wording**: `i18n/en_US.ts`, keys starting `<slug>.`; skins may override by key.
   - **Tables**: `meta.ts` (ids start with the slug; each may name a skin).

   When one needs another (a new feature needing both), say so in the plan.

4. Write the plan: what changes, by folder. Anything that needs the framework, a dependency or another game goes to
   `game-change-request` now, before any edit.

## 2. Making the change

- **Server decides:** the panel sends intents through `act()` and draws the view it is given. A new action is parsed
  and applied in `rules/` and `server/`, with engine tests.
- **Rules changes:** update the engine tests to the new values. Note the figures in `GAME.md` before the change (the
  pay table, the RTP, the limits), then run `npm run docs:write` and give both in the hand-off. A new parameter that
  moves the RTP goes into the game's `figures.ts` levers too.
- **Panels:** `PanelProps` only (view, names, player id, balance, server clock, `act`, error, `t`, assets). No `next/*`
  imports in the game package. Art and sounds by the skin's slot names (`assets.art(slot)`, `assets.sound(cue)`),
  other files by key (`assets.url(key)`, `assets.bytes(key)`). New files: `game-assets`.
- **Colours:** in the game's skins only, as tokens or colour slots, used as `var(--game-<slot>)` or the `--skin-*`
  tokens. `seams:check` rejects them anywhere else.
- **Wording:** every visible string through `t()`; add the key to `i18n/en_US.ts`.
- **Tests:** Vitest beside the code; React Testing Library and jsdom for the panel, with dotted `data-testid` values
  (`<slug>.<thing>`).
- **Comments:** each file starts with a summary comment; named exports; no barrel files.
- Copy patterns from the other games freely; edit only the games in scope.

## 3. Checking it

1. While working: `npx vitest run games/<slug>` and `node tools/typecheck.ts`.
2. Before handing off: `npm run check`, which must pass. Fix failures in the code; never weaken a check
   (`docs/DEVELOPMENT.md` section 6).
3. Play it: `game-verify`.

## 4. Finishing

1. Update `games/<slug>/GAME.md`: the prose of every section the change touches (mechanics, limits, payouts, how the
   RTP is worked out), and its figures with `npm run docs:write` (`docs:check` fails on stale ones). Then the game's
   section of `docs/ARCHITECTURE.md` (what changed, deviations, "What has run") and its TODO items. Remove finished
   items.
2. Run the end of `game-scope`, then hand off as in `docs/DEVELOPMENT.md` section 8. Don't commit unless asked.
