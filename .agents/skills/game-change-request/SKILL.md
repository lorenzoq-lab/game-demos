---
name: game-change-request
description: Propose a change outside the game scope in game-demos, such as a framework edit, a sweeping change or a new, removed or upgraded dependency, stop until the user answers, then keep the approved change in its own PR apart from the game work. Use when game work seems to need services/, packages/, apps/web outside the game's route folder, tools/, root configuration, another game, or any package change.
---

# Propose a change outside the scope

When to use it: `docs/DEVELOPMENT.md` sections 2, 3 and 4. A proposal comes before the change, not after it.

## 1. Try inside the game first

Look for a way that stays in `games/<slug>/` and the game's route folder: a helper in the game, a game colour slot, a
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
- **No:** take the alternative, or record what couldn't be done as a deviation in the game's section or as a
  `docs/TODO.md` item. Never work around the answer.
- **Changed:** what the user approves is what you do.

## 4. Keep it apart

An approved change goes in its own PR, apart from the game work, and lands first (`docs/DEVELOPMENT.md`, section 3).
While work is on `main`, that means its own commit, made first.

1. Make the change so it stands alone: its own code, tests and doc lines, nothing from the game. Where the game needs
   it, the game uses it; the change doesn't mention the game.
2. Check that it passes alone: `npm run check` with only this change would pass. If it only passes with the game work,
   the split is wrong; say so. `npm run scope:check -- none --approved <its files>` shows what it touches.
3. Keep files apart where you can. When one file must hold both (the docs, often), finish the framework change first
   and ask the user to commit it before you write the game's lines in that file: agents can't stage part of a file
   interactively. Otherwise, name the file and which lines belong to which change.
4. In the hand-off, list it apart from the game work: its files, any file shared with the game work and which lines go
   where, and a draft title and description for its PR or commit, saying which game needs it and why.
5. Commit only when the user asks; then commit it first, on its own, and the game work after.
