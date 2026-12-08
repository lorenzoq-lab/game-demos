---
name: game-skin
description: Add or change a skin for a game-demos game in scope (its tokens, colour slots, wording overrides and file swaps) and put it on a table, keeping the game's logic and layout as they are. Use when the user asks for a new look, theme, colour scheme or branded variant of a game, or to restyle one of its skins.
---

# A game's skins

How skins work: `docs/ARCHITECTURE.md` section 15. The rules: `packages/shared/src/skin.ts` (`skinProblems`), run on
every game at start-up and in the tests.

## What a skin is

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

## Adding a skin

1. The game must be in scope (`game-scope`). A skin changes the look only: `rules/` and the layout stay as they are.
2. Write `skins/<id>.ts` with `defineSkin({ id, nameKey, … })`, naming only what changes. Copy the shape of another
   game's second skin (`games/hello/skins/night.ts`).
3. Add its name key (`<slug>.skin.<id>`) to `i18n/en_US.ts`, and the skin to `others` in `skins/skins.ts`.
4. New art or sounds: their files and keys first (`game-assets`); a skin may name only keys the game lists.
5. To show it: give a table `skin: "<id>"` in `meta.ts`, or add a table (ids start with the slug), or use
   `?skin=<id>` while trying it out.
6. Colours go in the skin only: never a literal colour in `web/` (`seams:check`).

## Changing a skin

- Changing the default changes every skin that doesn't override that slot: check the others too.
- A new slot is added to the default skin and used by the panel; the other skins inherit it.
- A renamed or removed slot is removed from every skin and from the panel, in one change.

## Checking it

1. `npm run check`: the skin rules, contrast and the keys test run in it.
2. `game-verify`: open each table that uses the skin (or `?skin=<id>`), in light and dark site modes. The game's
   look shouldn't follow the site's mode, because its default sets every colour.
3. Write the skin into the game's section of `docs/ARCHITECTURE.md`, then hand off (`game-scope`).
