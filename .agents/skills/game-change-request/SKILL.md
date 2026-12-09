---
name: game-change-request
description: Propose a change outside the game scope in game-demos, such as a framework edit, a sweeping change or a new, removed or upgraded dependency, stop until the user answers, then keep the approved change in its own PR apart from the game work. Use when game work seems to need services/, packages/, apps/web, tools/, root configuration, another game, or any package change.
---

# Propose a change outside the scope

When to use it: `docs/DEVELOPMENT.md` sections 2, 3 and 4. A proposal comes before the change, not after it.

## 1. Try inside the game first

Look for a way that stays in `games/<slug>/`: a helper in the game, a game colour slot, a
wording override, a test RNG in `rules/`. Write down what you tried; it goes in the proposal.

## 2. Write the proposal

Put it in your reply, short, in this shape:

> **Proposal: <one line>**
>
> - **What:** <the change>, in <files>.
> - **Why the game needs it:** <what fails without it, and what you tried inside the game>.
> - **Reach:** <other games, tests, VCW: the SDK copy, the move of the game>.
> - **Alternative:** <a way inside the game, and its cost>.
> - **Check:** <how it will be tested and seen working>.
>
> May I make this change?

For a dependency, add:

> - **Package:** <name>@<exact version>, <size>, <licence>. VCW uses <version / doesn't use it>. In <which
>   package.json>. Why the current stack can't do it: <reason>.

One change per proposal; one package per dependency proposal.

## 3. Stop

Wait for the user's answer. Don't make the change, prepare it in the working tree, or install anything meanwhile. Work
on parts of the task that don't depend on it, if there are any.

- **Yes:** make exactly that change and add it to the scope line ("framework: …" or "dependency: …"). Record it in
  `docs/ARCHITECTURE.md`: a dependency in section 10, a framework change where it is described. It is its own PR
  (step 4).
- **No:** take the alternative, or record what couldn't be done in the game's `NOTES.md`, as a deviation or an
  item left to do. Never work around the answer.
- **Changed:** what the user approves is what you do.

## 4. Keep it apart

The rule is in `AGENTS.md` (an approved change lands first, on its own) and `docs/DEVELOPMENT.md` section 3. To carry
it out:

1. Make the change on its own branch, `framework/<topic>` from `origin/development` (`docs/DEVELOPMENT.md`, section
   10), so it stands alone: its own code, tests and doc lines, nothing from the game. Where the game needs
   it, the game uses it; the change doesn't mention the game.
2. Check that it passes alone: `npm run check` with only this change would pass. If it only passes with the game work,
   the split is wrong; say so. `npm run scope:check -- none --approved <its files>` shows what it touches.
3. Keep the game's work off the framework branch. It starts from `development` once the framework PR has landed, or,
   if it can't wait, from the framework branch (section 10). A file both need (the docs, often) gets the framework's
   lines on the framework branch and the game's on the game's.
4. In the hand-off, list it apart from the game work: its branch, its files, and a draft title and description for its
   PR in tech-core's sections (`PULL_REQUEST_TEMPLATE.md`), saying which game needs it and why.
5. Commit, push and open the PR only when the user asks (AGENTS.md, Git): the framework's first, the game's after.
