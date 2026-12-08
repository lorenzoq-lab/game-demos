---
name: game-change
description: Change an existing game in game-demos that is in the session's game scope, such as its rules, panel, skins, wording, tables or tests, without touching the framework or adding dependencies. Use for fixes, tuning, new features, restyling, a new skin, theme or colour scheme, and iteration on a game's folder under games/.
---

# Change a game

Rules: `AGENTS.md` and `docs/DEVELOPMENT.md`. The game's layout: `docs/ARCHITECTURE.md` section 4.

## 1. Before changing anything

1. The game must be in scope (`game-scope`). If it isn't, stop and ask.
2. Read the game's document (`games/<slug>/GAME.md`), its notes (`games/<slug>/NOTES.md`), and the folders you will
   touch, with their tests.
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
  imports in the game package. Files by key: preloaded art and sounds with `assets.file(key)`,
  others with `assets.url(key)` or `assets.bytes(key)`. New files: `game-assets`.
- **Colours:** in the game's skins only, as tokens or colour slots, used as `var(--game-<slot>)` or the `--skin-*`
  tokens. `seams:check` rejects them anywhere else.
- **Wording:** every visible string through `t()`; add the key to `i18n/en_US.ts`.
- **Tests:** Vitest beside the code; React Testing Library and jsdom for the panel, with dotted `data-testid` values
  (`<slug>.<thing>`).
- **Comments:** each file starts with a summary comment; named exports; no barrel files.
- Copy patterns from the other games freely; edit only the games in scope.

## 3. Skins

How skins work: `docs/ARCHITECTURE.md` section 15. The rules: `packages/shared/src/skin.ts` (`skinProblems`), run on
every game at start-up and in the tests.

### What a skin is

- Each game has `skins/default.ts`, which fills **every** colour token and colour slot, and other skins
  (`skins/<id>.ts`) that name only what they change; the rest comes from the default. `skins/skins.ts` lists them,
  with the colour slots.
- A skin can set:
  - `tokens`: the site's design tokens (`bg`, `surface`, `text`, `accent`, the fonts and others). Colours are
    `#rrggbb`.
  - `colors`: the game's own colour slots, used in the panel as `var(--game-<slot>)`. Slot names are lowercase words
    joined by hyphens.
  - `wording`: overrides of the game's own keys (`<slug>.…`), such as a brand line.
  - `files`: asset key → the asset key this skin uses in its place (another felt, another track). Both are in the
    game's `assets/keys.ts`; the swapped key is one the game preloads.
- Contrast: each skin's text and background pairs must reach the minimum ratio in `packages/shared/src/tokens.ts`.
  A failing pair is fixed by changing the colour, not the check.
- Which skin a table shows: `?skin=<id>` on the page, else the table's `skin` in `meta.ts`, else the deployment's
  `GAME_SKINS`, else the default.

### Adding a skin

1. A skin changes the look only: `rules/` and the layout stay as they are.
2. Write `skins/<id>.ts` with `defineSkin({ id, nameKey, … })`, naming only what changes. Copy the shape of another
   game's second skin (`games/hello/skins/night.ts`).
3. Add its name key (`<slug>.skin.<id>`) to `i18n/en_US.ts`, and the skin to `others` in `skins/skins.ts`.
4. New art or sounds: their files and keys first (`game-assets`); a skin may name only keys the game lists.
5. To show it: give a table `skin: "<id>"` in `meta.ts`, or add a table (ids start with the slug), or use
   `?skin=<id>` while trying it out.
6. Colours go in the skin only: never a literal colour in `web/` (`seams:check`).

### Changing a skin

- Changing the default changes every skin that doesn't override that slot: check the others too.
- A new slot is added to the default skin and used by the panel; the other skins inherit it.
- A renamed or removed slot is removed from every skin and from the panel, in one change.

## 4. Checking it

1. While working: `npx vitest run games/<slug>` and `node tools/typecheck.ts`.
2. Before handing off: `npm run check`, which must pass. Fix failures in the code; never weaken a check
   (`docs/DEVELOPMENT.md` section 6).
3. Play it: `game-verify`. For a skin, open each table that uses it (or `?skin=<id>`), in light and dark site modes:
   the game's look shouldn't follow the site's mode, because its default sets every colour.

## 5. Finishing

1. Update `games/<slug>/GAME.md`: the prose of every section the change touches (mechanics, limits, payouts, how the
   RTP is worked out), and its figures with `npm run docs:write` (`docs:check` fails on stale ones). Then its
   `NOTES.md` (what changed, deviations, a new skin, "What has run", "Left to do"). Remove finished items.
2. Run the end of `game-scope`, then hand off as in `docs/DEVELOPMENT.md` section 8. Don't commit unless asked.
