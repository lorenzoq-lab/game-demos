---
name: game-assets
description: Add, replace or remove a game-demos game's files (art, sounds, fonts, data) as asset keys, preload them or swap them in a skin, build and pin them, and keep their sources in DVC. Use when a game in scope needs a new or changed file, or when its sources need pulling, adding or pushing.
---

# A game's assets

How assets work: `docs/ARCHITECTURE.md` sections 8 (delivery) and 9 (sources). Standing rules: the Assets part of
`AGENTS.md`.

## What an agent may and may not run

- **Yes:** `npm run assets:build -- <slug>`, `npm run assets:report`, `npm run assets:status -- <slug>`,
  `npm run assets:pull -- <slug>`, `npm run doctor`.
- **Yes, in scope:** `npm run assets:add -- <slug>`, which records the sources on this machine (`dvc add`, updating
  `src.dvc`), and `npm run assets:push -- <slug>`, which adds them to the team's shared drive, reporting afterwards
  what went up (`AGENTS.md`, Publishing).
- **Never:** the commands `AGENTS.md` keeps for a person, hand-written `.dvc` files or `.dvc/` config, or reading the
  secrets it names (`AGENTS.md`, Publishing, spending and secrets, and Assets).

## Adding or changing a file

1. Put the source file under `games/<slug>/assets/src/` (or `generated/` when a `dvc.yaml` step makes it). Its key is
   its path there: lowercase, `a-z 0-9 . _ -`, with an extension. A new extension the framework doesn't know is a
   framework change (`game-change-request`).
2. Add the key to `assets/keys.ts`.
3. Reach it from the code:
   - **Art or a sound drawn or played at once:** add the key to the game's `preload` list (`assets/assets.ts`), and
     the panel asks `assets.file(key)`. A skin that wants another file swaps the key in its `files` (key → key).
   - **A file read as data** (an atlas, a font, a video): the panel asks `assets.url(key)` or `assets.bytes(key)`,
     with the key in one exported list so the keys test can see it.
4. Update the game's keys test (see `games/sprint-royale/assets/keys.test.ts`): every key is valid and listed once,
   every skin's files and every key read by the code are in the keys, and the default skin has exactly the slots the
   panel draws.
5. `npm run assets:build -- <slug>`: builds `dist/media/<slug>/<version>/` and moves the pin in
   `games/<slug>/assets.lock.json`, which is committed with the code. It stops on a missing file and writes nothing.
6. In the browser (`game-verify`), `window.__mediaMisses` stays `0` or undefined. A miss is a key the panel asked for
   but the game doesn't list: a bug.

## Sources in DVC

1. `npm run assets:status -- <slug>` shows what changed.
2. `npm run assets:add -- <slug>`, which updates `src.dvc`, then `npm run assets:push -- <slug>`. Say which files went
   up and their size. A failed push is safe to run again: DVC sends only what the drive lacks. Without the drive
   connected here, say so: the branch can't be pushed until someone pushes the sources (`AGENTS.md`, Git).
3. Commit `src.dvc` with the code (only when the user asks for a commit). `assets/src/` itself stays out of git.
4. Before the branch is pushed or its PR drafted, `npm run assets:status -- <slug>` reports the drive in sync
   (`docs/DEVELOPMENT.md`, section 10).

Removing a key: take it out of `keys.ts`, the skins and the code, rebuild, and leave old source files and pushed
objects alone; cleaning the drive is a manager's job.
