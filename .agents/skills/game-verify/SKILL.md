---
name: game-verify
description: Play a game-demos game in a browser on the local service (port 3300) to confirm a change works, in development and, when it matters, in a production build, and report what ran and what was not tried. Use after changing a game and before handing off.
---

# See a game run

Tests prove the code; this proves the game. Report only what you saw.

## The server

- The service runs on **port 3300 only**: `npm run dev` (or the `game-demos` launcher in `.claude/launch.json`).
  Ports 3000, 3100, 3101 and 3200 belong to other projects: never use or stop them.
- If something is already on 3300, it is probably the user's dev server: reuse it; don't start another.
- Chips, sessions and tables live in memory: a restart resets them.
- You need a browser you can drive. If you have none, give the user the steps below and ask for what they see.

## In development

1. Open `http://localhost:3300/`: the game's card is on the hub, with its title, summary and thumbnail.
2. Open `/<slug>/`: it joins the first table with a free seat. `/<slug>/t/<tableId>` joins that table.
3. Play what changed, then one ordinary round:
   - the game's own balance follows every round (the host draws nothing around the game);
   - each feature, bonus or overlay the change touches;
   - each skin's table, if skins changed (`meta.ts` lists them);
   - dialogs, buttons and keyboard use for what changed.
4. Check the console: no errors or warnings from the game, and `window.__mediaMisses` is `0` or undefined.
5. If the game has development-only previews (such as `?state=`), use them for states that are hard to reach by
   playing, and say that a preview, not a played round, showed them.
6. Check a narrow window (about 375 × 812) if the layout changed.

## In a production build

Use it when a change touches styles, previews, loading or assets, and for every new game:

1. Stop the dev server on 3300 (one you started; ask before stopping the user's).
2. `npm run build`, then `npm start` in the background: the same port.
3. Repeat the checks above. Development-only previews and buttons must be absent, and a dev-only game
   (`devOnly` in the catalog) must be missing from the hub, its pages answering 404.
4. Stop it and start the dev server again, so the user finds it as before.

Don't edit `.claude/launch.json` or other configuration to do this.

## Reporting

- **Ran:** each thing you did and what you saw, with figures (balances before and after, a win).
- **Not tried:** phones, Safari, a second player at a table, any feature you couldn't reach. Say so plainly.
- Screenshots help the user. Name the window size you used.
