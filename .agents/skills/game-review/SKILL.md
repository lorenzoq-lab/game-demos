---
name: game-review
description: Review a change in game-demos (the working tree, a commit or a branch) against the agents' rules, covering the game scope, the separate PR for framework changes, weakened checks, the game's logic and look, and the docs, without changing anything. Use before handing off or committing, when asked to review an agent's work, or before opening a PR.
---

# Review a change

Read-only: report what you find and change nothing. The rules are `AGENTS.md` and `docs/DEVELOPMENT.md`.

## 1. What is being reviewed

- **The working tree** (the default): `git status --short` and `git diff`, untracked files included.
- **A commit or a branch:** `git show <commit>` or `git diff origin/development...<branch>`. Apply the same steps to its paths.
- **The scope:** the games the change was for, from the user or the work's hand-off. If nobody says, ask.

## 2. The checks that run

1. `npm run scope:check` (the scope from `.scope.json`; check its approvals against what the user said in the
   conversation), or `-- <slugs | none> --approved <paths and package:names the user approved>`, for the working tree; with `--base <ref> --head <ref>` for a commit (`--base <commit>~1 --head <commit>`) or a branch
   (`--base <the commit it started from, from git merge-base origin/development <branch>> --head <branch>`). Every path outside the scope or the approvals is a finding. Run it once per
   commit when framework and game work are meant to be apart: each commit should pass with its own scope.
2. `npm run check`, which includes `guards:check` (suppressions with no reason, skipped or focused tests, randomness or
   the clock read in an engine, and skills out of step) and `docs:check` (each game's `GAME.md` follows the template
   and its figures match its code).

Quote both results. If you made the change yourself and `npm run check` passed on this exact tree (no edit since that
run), quote that run instead of running it again; a reviewer that didn't make the change runs both.

## 3. What only reading finds

For each point, name the file and line, or say it is clean:

1. **Scope:** a shared file under review (`catalog/`, the lockfile, a game's `package.json` or `tsconfig.json`) changes only
   the scope's own lines.
2. **The split:** framework, sweeping and dependency changes are apart from the game work, each able to pass the
   checks alone, on its own `framework/<topic>` branch and PR, first (`docs/DEVELOPMENT.md`, section 3). Look for game code inside
   a framework change, and framework changes hidden in game commits.
3. **Approval:** each framework change and package was approved by the user, by name, before it was made.
4. **Logic and look:** a visual change leaves `rules/` alone; a rules change was asked for, with figures before and
   after; a port keeps both, and each deviation is written down (`docs/DEVELOPMENT.md`, section 5).
5. **Server decides:** the panel sends intents and draws the view; no outcome, payout or balance is worked out in
   `web/`.
6. **Weakened checks:** reasons given for new suppressions hold up; assertions that changed match a requested change
   of behaviour; no test was deleted to pass.
7. **The game's rules:** colours in skins, wording through `t()`, files by asset key, keys tested, `data-testid`
   values dotted, a summary comment at the top of each new file.
8. **Docs kept true:** the prose of the game's `GAME.md` still says what the code does (the mechanics, the limits, how
   the RTP is worked out: `docs:check` holds only the figures, and `scope:check` lists the games whose rules changed
   while their document didn't); a `figures.ts` that works its figures out rather than writing them down; the game's
   `NOTES.md` (what changed, deviations, what has run, what is left, finished items removed) matches the change; nothing claimed as run that wasn't.
9. **Assets on the drive:** for each game whose `.dvc` files changed, `npm run assets:status -- <slug>` reports the
   drive in sync before a push or PR (`AGENTS.md`, Git); where the drive isn't connected here, say it wasn't checked.
10. **Never:** nothing `AGENTS.md` forbids happened: `packages/sdk/src` edited, a secret read or printed, a `.dvc`
    file written by hand, a command kept for a person run, a git push the user didn't ask for.

## 4. The report

- A verdict first: ready, or ready after the listed fixes, or not ready.
- The findings, most serious first, each with its file and line, why it matters, and the fix.
- What you didn't check, and why.
