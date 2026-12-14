# Where packages/sdk comes from

Everything in this folder except this file is a copy of `packages/sdk` in virtual-casino-world (VCW),
kept byte for byte so games built here move there unchanged.

| What                   | Value                                        |
| ---------------------- | -------------------------------------------- |
| Copied from            | VCW's repository (`../virtual-casino-world`) |
| VCW commit             | `92cdf59d76da2916c2b44baa6d731b93a558ec43`   |
| Last SDK change in VCW | `d349922c346f4346885bf11b3ea654ba94d5794e`   |
| Copied on              | 2026-12-07                                   |

## Rules

- Never edit the copied files here, `src/` included. Prettier and ESLint skip `src/` so its formatting stays VCW's.
- `npm run sdk:diff` compares this folder with VCW's committed copy (HEAD, or `--ref <ref>`) and fails on any
  difference. It runs only when asked, not in `npm run check`. When VCW's SDK changes, copy its files again with `git -C <VCW> show <commit>:packages/sdk/<file>` and
  update the table above.
- What we add to the contract goes outside this folder, in `packages/shared` (VCW's `package.json` exports only the
  SDK's root), linted and formatted like the rest of the repository, and is proposed to VCW. Once VCW has it, it moves
  here with the next copy, and the games' imports change from `@game-demos/shared/...` to `@casino/sdk`.

## Additions

| File                           | What                                                                                                                                                  | Why                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared/src/panel.ts` | `PanelProps` (`@game-demos/shared/panel`): what a host passes a game's 2D panel                                                                       | VCW has no panel contract yet; panels written to it mount in game-demos' host and VCW's rail unchanged                                                     |
| `packages/shared/src/panel.ts` | `PanelAssets` (`PanelProps.assets`): the game's files: a preloaded key's URL after the table's skin's swaps, a streaming URL or the bytes, all by key | VCW's skins are interface-only; ours may swap a game's files, so the host resolves the swaps and the panel asks by key                                     |
| `packages/shared/src/panel.ts` | `PanelProps.openTable`: a panel asks the host to open another of its game's tables, by id                                                             | A game's own screens (a roster of stake tables, each in its own skin) move the player between its tables; how is the host's (here a page, in VCW its rail) |
