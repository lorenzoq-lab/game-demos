# game-demos: how agents develop games

Written on 2026-12-07. This is the procedure every AI agent follows when it changes a game here, whatever model or tool
runs it. The standing rules it applies are in [AGENTS.md](../AGENTS.md); how the project is built is in
[ARCHITECTURE.md](ARCHITECTURE.md). The step-by-step skills that carry it out are in `.agents/skills/` (section 9).

The aim: an agent improves the games it was given and leaves everything else as it found it. Games are plugins on a
shared framework that moves to VCW; a change to the framework, or a new dependency, reaches every game and VCW, so it is
the user's decision, never a side effect of game work.

## 1. First: the game scope

Before anything else, the agent learns from the user which games it may modify: the **game scope**. It may read the
rules first (AGENTS.md, tech-core's guardrails, this file); it makes no plan, edit or file-changing command until the
scope is set.

- If the user's request names the games ("tune sprint-royale's paytable"), those are the scope: the agent states them
  back in its first reply. Otherwise it asks, as its first reply, and waits for the answer.
- The scope is a list of slugs. A new game is named by the slug it will have (`new:<slug>`).
- An empty scope is valid: framework or documentation work that touches no game (section 3 then applies to everything).
- **Setting up a checkout needs no scope**, because it changes no tracked file: `npm install` or `npm ci` (the pinned lockfile),
  copying `.env.example` to `.env`, `npm run dev`, `build`, `start`, `check` and `doctor`, and `assets:pull` once a
  person has run setup. It is neither game nor framework work, so the agent goes ahead and says so. `npm run setup`
  and `tools/bootstrap.ps1` stay a person's (AGENTS.md). Before handing off, `git status` must be clean: if setup
  rewrote a tracked file (`npm install` can rewrite the lockfile), revert it and report why. If setup turns up a
  problem that needs a tracked file changed, that fix is framework work: the scope and section 3 apply to it. The
  steps are in the `dev-setup` skill.
- The scope is the user's words. It never widens by inference: "the slot games", "all of them" or a fix that would be
  neater in a second game are not a wider scope. Ask, naming the slugs.
- It holds for the session. When the user widens it, the agent restates the new list.
- Every hand-off ends with the scope check (section 8).

The question to ask, and the scope line to state back, are in the `game-scope` skill.

## 2. What the scope covers

A game in scope covers these paths, and only these:

| Path                                                                                | What may change                                                                                                              |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `games/<slug>/**`                                                                   | Anything, within the rules below and AGENTS.md; `scope:check` lists the game's `package.json` and `tsconfig.json` for review |
| `catalog/index.ts`, `catalog/cards.ts`, `catalog/panels.ts`, `catalog/package.json` | The game's own entry, imports and workspace line: adding, changing or removing them                                          |
| `package-lock.json`                                                                 | Only the workspace lines npm writes for `games/<slug>`: no external package changes                                          |
| `games/<slug>/assets.lock.json`, `games/<slug>/assets/*.dvc`                        | Through `assets:build` and the DVC commands only, never by hand                                                              |

Everything else is **framework**: `services/`, `packages/`, `apps/`, `tools/`,
`catalog/`'s structure, the root configuration (`package.json`, `.npmrc`, `tsconfig*.json`, `eslint.config.mjs`,
`vitest.config.ts`, `.prettier*`, `.gitignore`, `.dvcignore`, `.husky/`, `Dockerfile`), `.claude/`, `.agents/`,
`AGENTS.md`, `CLAUDE.md` and the other sections of the docs. Other games are framework too, for this purpose: read them
and copy their patterns, never edit them.

Example: adding sprint-royale needed a new font type (`woff`) in `packages/shared/src/assets.ts`. Under these rules
that one line is a framework change and needs the user's yes on its own, though the rest of the work is in scope.

## 3. Changes that need the user's yes first

Some changes are out of bounds for an agent unless the user asks for that specific change, or approves it when the
agent proposes it. Approval is for the change described, in this session; it doesn't cover the next one.

**Framework changes:** any edit to the framework paths in section 2.

**Sweeping changes**, framework or not. Stop and ask before any of these:

- The contract: `GameDef`, `PanelProps` and `PanelAssets` (`packages/shared/src/panel.ts`), the catalog's `GameEntry`, game
  metadata, the table API, sessions or the ledger. (`packages/sdk/src` is never edited at all: AGENTS.md.)
- The skin schema, the tokens, the site skin or Tailwind's theme.
- Routing, reserved paths, the panel host or the hub.
- The asset pipeline: key rules, media types, manifests, the asset tools, DVC or rclone configuration.
- Tooling and its configuration: lint, format, type check, test runners, hooks, npm scripts, the dev launcher.
- The same change made in several games, or a pattern moved out of a game into shared code.
- Renaming or moving many files, reformatting code that isn't otherwise being changed, or rewriting code that works "for
  consistency".
- Deleting tests, or changing what a test asserts other than with a matching change of behaviour the user asked for.
- A change of a game's rules or maths the user didn't ask for (section 5).

**Dependencies:** adding, removing or upgrading any external package in any `package.json` (a game's included), a tool
in `tools/tools.lock.json`, a runtime download, a script or font loaded from a third-party URL, or code copied in from a
library (vendoring is a dependency). See section 4.

To propose one, the agent stops, writes a short proposal in its reply and waits. The proposal names:

1. **What:** the change, and the files it touches.
2. **Why the game can't do without it:** what was tried inside the game.
3. **Reach:** which games, tests and VCW moves it affects.
4. **Alternatives:** at least one way that stays inside the game, and its cost.
5. **How it will be checked.**

The `game-change-request` skill writes it. A refused proposal is recorded as a deviation or a TODO item, not worked
around.

**An approved change goes in its own PR.** Every architectural, framework, sweeping or dependency change is a PR of its
own, apart from the game work, even when the game work needs it:

- It holds only that change: its code, its tests, and its own lines in the docs (section 10 for a dependency, the
  section that describes the framework part). The game's own files stay out of it.
- It passes `npm run check` without the game work, and lands first; the game's PR builds on it. Its description says
  which game needs it and why.
- One approved change per PR, unless the user approved several together as one.
- It is a branch of its own, `framework/<topic>`, and a PR into `development`; the game's branch follows (section 10).
- Agents commit only when asked. Until then they keep the two apart, never mixing a framework change into a game
  file, and name them separately in the hand-off (section 8), so the split can be made. A file
  holding both (the docs, often) is named, with which lines belong where.

Why: a framework change is reviewed for every game and for VCW; inside a game's PR it gets a game's review. Kept apart,
it can be reverted, or sent to VCW, on its own.

## 4. Dependencies

- **Installing what is already pinned is not adding:** `npm install` and `npm ci` against the committed lockfile are
  fine.
- **Every addition, removal or upgrade needs the user's yes** (section 3), one package per proposal. AGENTS.md lets a
  library from a tech-core guide's list be added "when the code first needs it"; for an agent that moment is when it
  proposes the library, not when it installs it. ARCHITECTURE.md section 10 lists the libraries already expected.
- The proposal also gives: the exact version, the package's size and licence, whether VCW uses it (then the same
  version as VCW), and why the existing stack can't do the job.
- Once approved: exact pins (`.npmrc` has `save-exact`), in the narrowest `package.json` that needs it (a game's own
  when only that game uses it), and recorded in ARCHITECTURE.md (section 10), or in the game's `NOTES.md` when only it uses the package.
- Never: a dependency added to get past a type error or a lint rule, a CDN `<script>`, a package from outside the npm
  registry, or a download whose checksum isn't from its publisher (AGENTS.md).

## 5. A game's logic and its look

- **The rules are the server's.** `rules/` holds the maths: odds, pay tables, bet limits, RTP, outcomes. Randomness
  comes only from the RNG the service passes in; the client never decides an outcome (AGENTS.md).
- **Logic changes only when asked.** A change of payouts, odds, limits or flow needs the user's request for that game,
  and the hand-off gives the figures before and after (an RTP, a pay table, a limit), from the game's `GAME.md` before
  the change and after `npm run docs:write`. Tests change with it, to the new values; they are not loosened.
- **The game's document says what the game does.** `games/<slug>/GAME.md` follows `docs/templates/GAME.md` (overview,
  mechanics, bets, limits and tables, payouts, RTP, the RTP's levers). Its figures blocks come from the game's
  `figures.ts`, which works them out from the rules' own constants and functions (the engine's settle, its pay table,
  a simulation-checked RTP), never writes them down; `npm run docs:write` rewrites them and `docs:check` fails when one
  is stale. The prose is the agent's: a change to `rules/`, `server/` or `meta.ts` updates every section it touches, in
  the same change, and `scope:check` names a game whose rules changed while its document didn't. The RTP is reported as
  the rules give it: a low or odd figure is raised with the user, never tuned unasked.
- **A visual request doesn't touch `rules/`, and a rules request doesn't restyle.** When one needs the other, say so
  first.
- **Ports keep the logic and the look.** Anything that had to change is a deviation, listed in the game's `NOTES.md`
  with its reason.
- **Look through the skin.** Colours are skin slots, wording goes through `t()` and files are asset keys (AGENTS.md);
  `seams:check` and the keys test enforce it.

## 6. Never weaken a check

To make a check pass, fix the code. Never:

- add an `eslint-disable` or `@ts-expect-error` without a reason specific to that line, written next to it and named
  in the hand-off, or a `@ts-ignore` at all;
- skip, focus or delete a test (`.skip`, `.only`, `.todo`), or change an assertion to match a result nobody asked for
  (a test that needs a file only some machines have may run conditionally, `skipIf` or `runIf`, with that reason as a
  comment on the line above);
- edit a check's tool or configuration (`tools/check-seams.ts`, ESLint, tsconfig, Prettier's ignore list), add a
  `seams:check` exception, or move a colour or a game name somewhere the check doesn't look;
- edit a `GAME.md` figures block by hand, or have a `figures.ts` write a figure down instead of working it out, to get
  past `docs:check`;
- commit with `--no-verify`, or run a narrower command and report it as `npm run check`.

When a check seems wrong, say so and propose the change (section 3).

`npm run guards:check`, part of `npm run check` and the pre-commit hook, enforces what code can: a lint or type
suppression needs a reason after it (`-- why`) or as a comment on the line above; `@ts-ignore` and `@ts-nocheck` are
refused, and so is a file-wide `eslint-disable` that names no rules; no focused, skipped or to-do tests, and no
conditional ones without their reason above; no randomness or clock read in a game's `rules/` or `server/` (section 5);
and the skills match their stubs and AGENTS.md's table of skills (section 9). The rest of this section is for the
reviewer (`game-review`).

## 7. The loop

Each skill in section 9 follows these steps:

1. **Start:** `npm run env:check`, and `npm run sync` if the branch is behind `development`; a new piece of work on
   its own branch (section 10). **Scope:** set it (section 1).
2. **Read:** AGENTS.md, this file, the game's `GAME.md` and `NOTES.md`, the game's code and its
   tests. For a port, the source project too.
3. **Plan:** say what will change, grouped by folder, before changing it. Anything in section 3 is named here, as a
   proposal, not discovered halfway.
4. **Change:** small steps, each with its tests (Vitest beside the code; React Testing Library for panels). Follow the
   game folder's layout (ARCHITECTURE.md section 4) and the existing game closest to it.
5. **Check:** `npm run check` passes. Run the narrower commands while working; the hand-off needs the full one.
6. **See it run:** play it in a browser on the dev server, port 3300 (`game-verify`). What was not tried is said, not
   implied.
7. **Write it down:** the game's `GAME.md` (its prose, and its figures by `npm run docs:write`), its `NOTES.md`
   (what changed, deviations, "What has run", "Left to do"), kept true; finished items are removed.
8. **Review and hand off:** `game-review` reads the change against these rules; then hand off (section 8). Commit only
   when the user asks (AGENTS.md, Git).

## 8. Hand-off

Every agent's last message on a piece of work gives:

- **Branch:** its name, and whether it has the latest `origin/development` (section 10).
- **Scope:** the games it was given.
- **Scope check:** `npm run scope:check`'s output (`game-scope`): the changed paths, each inside the scope (section 2), or listed as approved
  framework or dependency changes with the user's approval. A path outside both is reverted, or named as a mistake.
- **The split:** the approved changes as their own branch and PR, listed apart from the game work, with any file that
  holds both and which lines go where (section 3).
- **What changed**, per game, and every deviation and new line-level suppression (section 6); for a change of rules,
  the figures before and after (section 5), and for each `documents` line of the scope check, what was updated.
- **Checks:** `npm run check`'s result, quoted.
- **Assets:** for a change to a game's sources, what `assets:push` sent (files and size) and that `assets:status` reports
  the drive in sync, or that the drive isn't connected here (section 10).
- **What ran** in the browser, and what was **not tried**.
- **Found, not fixed:** problems seen outside the scope, as notes or TODO proposals; not fixed in passing.

## 9. Skills

The skills are plain Markdown in the open Agent Skills format: one folder per skill under `.agents/skills/`, each with a
`SKILL.md` (a `name` and `description`, then the steps). Codex, Cursor and other agents are reported to look in
`.agents/skills/` (not yet tried here); any other agent reads them by path from AGENTS.md's table of skills, which says
when to use each. Claude Code finds them through a stub of each in `.claude/skills/`, which only points at the
canonical file. A Windows checkout can't make symlinks without extra settings, so the stub stands in for one. Change a skill in `.agents/skills/`
only, and keep each stub's `name` and `description` the same as its canonical file's.

Skills hold procedure. The rules stay in AGENTS.md and this file, and a skill links to them rather than restating
them, so they can't drift apart.

## 10. Branches and pull requests

The rules are in AGENTS.md (Git). The workflow is tech-core's branch model: work branches go into `development` by
pull request; a person releases `development` into `main` (with `staging` between them once there is an environment).
Agents never commit on, push to or merge into those shared branches.

**At the start of every session and task:**

1. `npm run env:check`. Claude Code's session hook runs it with `--fetch` and prints only what needs doing; other
   agents run it themselves (`npm run env:check -- --fetch` to measure against the latest `origin/development`).
2. If it says the branch is behind `origin/development`: `npm run sync`, before anything else. It fetches, then
   rebases a branch that was never pushed onto `origin/development`, merges `origin/development` into a branch that
   was (a rebase would need a force push), or fast-forwards `development` itself. It refuses on `main` or `staging`,
   with uncommitted changes, or mid-rebase, and runs `env:check` afterwards, which says if the packages changed
   (`npm install`).
3. On a conflict, `sync` stops and says how to finish (`git rebase --continue` or `git merge --continue`) or undo it
   (`--abort`). Resolve a conflict only when it is clearly in your own change; otherwise ask the user.

**A new piece of work** starts its own branch from the latest trunk: `git switch -c <name> origin/development`, named
`framework/<topic>` or `<slug>/<topic>` (`<slug>/new` for a new game). A branch holds one PR's worth of work.

**Framework first.** An approved framework change (section 3) is a `framework/<topic>` branch of its own. The game's
branch starts from `development` once the framework PR has landed. If the game work can't wait, start the game's
branch from the framework branch; once the framework PR lands, `npm run sync` takes `development` in, and the game's
PR shows only the game's changes.

**Commit, push and the pull request,** each only when the user asks (AGENTS.md, Git):

- Commits go on the work branch; the pre-commit hook runs `npm run check`.
- Before the push, the sources are on the drive (AGENTS.md, Git): for each game whose `.dvc` files the branch changes
  (`git diff --name-only origin/development...HEAD`), `npm run assets:status -- <slug>`, then
  `npm run assets:push -- <slug>` if anything is missing; then `git push` runs the pre-push check. Where the drive
  isn't connected on this machine, stop and say so: no push and no PR.
- `git push -u origin <branch>` pushes the work branch, never a shared one, never with force.
- The pull request goes into `development`. Draft its title and body in tech-core's sections, as in
  `PULL_REQUEST_TEMPLATE.md` (Summary, Test plan, Config / env), with the scope check's output and, for a framework PR,
  which game needs it. Open it only after the user approves that exact title and body, and never merge it.

**Moving a branch that started from `main`** (made before `development` was the trunk): `npm run sync` handles it like
any other: a branch never pushed is rebased onto `origin/development`, a pushed one merges it.
