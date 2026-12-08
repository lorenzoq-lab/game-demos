---
name: game-scope
description: Set which games an agent may modify in game-demos before any work starts, and check the changed paths against that scope before handing off. Use at the start of every game-demos session or task, when the user names or changes the games in scope, and before reporting work as done.
---

# Game scope

The rules are in `docs/DEVELOPMENT.md`, sections 1, 2 and 8. This skill carries them out.

## At the start

1. Look for the games in the user's request. Only slugs the user named count; "the slots" or "everything" don't.
2. If there are none, ask before any plan, edit or file-changing command (reading the rules first is fine), and wait:

   > Which games may I modify in this session? Give their slugs (today: `hello`, `live-roulette`, `sprint-royale`),
   > or `new:<slug>` for a new game, or "none" for framework or docs work only. I'll read the others but not change
   > them.

   List the current slugs from `catalog/index.ts` (or the folders under `games/`), not from memory.

3. State the scope back in one line, with what it allows beyond the games, which is nothing unless the user said so:

   > Scope: `sprint-royale`. Framework changes: none approved. Dependencies: none approved.

4. Keep that line true for the session. Restate it when the user widens or narrows it. A framework change or
   dependency the user approves is added to it by name, e.g. "framework: `woff` media type in
   `packages/shared/src/assets.ts`".

## Before handing off

1. Run the scope check with the scope line's games and approvals:

   ```
   npm run scope:check -- <slugs, or none> --approved <each approved file or folder/, and package:<name> for a package>
   ```

   A new game is `new:<slug>` there too. To check work that is already committed, add `--base <ref>` (and
   `--head <ref>` for a range that ends before the working tree): `--base HEAD~1 --head HEAD` checks the last commit.

   It sorts every changed file, untracked ones too, into **in scope**, **review** (a shared file where only the
   scope's own lines may change: `catalog/`, `docs/ARCHITECTURE.md`, `docs/TODO.md`, a lockfile with no package
   changes), **approved** and **outside**, and lists every external package added, removed or changed against `HEAD`.
   It fails on any path outside and any package not approved. Under **documents** it lists each game in scope whose
   rules, server, tables or figures changed while its `GAME.md` didn't.

2. For each **review** line, read that file's diff and confirm it changes only the scope's own lines. For each
   **documents** line, reread that game's `GAME.md` against the change and update it, or say in the hand-off why it
   still holds.
3. Revert anything outside the scope that you changed by mistake, or name it plainly as a mistake if it can't be
   reverted safely. Never leave it unmentioned, and never add a path to `--approved` that the user didn't approve.
4. Put the result in the hand-off: the scope line and the check's output. The approved changes are their own PR or
   commit, apart from the game work and before it (`game-change-request`, step 4): list them as such.

Where `scope:check` can't run (no git), sort `git status --short` by hand against `docs/DEVELOPMENT.md` section 2, and
check that the lockfile's diff adds no external package.
