# Where packages/sdk comes from

Everything in this folder except this file and `additions/` is a copy of `packages/sdk` in virtual-casino-world (VCW),
kept byte for byte so games built here move there unchanged.

| What                   | Value                                      |
| ---------------------- | ------------------------------------------ |
| Copied from            | `D:/Projects/virtual-casino-world`         |
| VCW commit             | `92cdf59d76da2916c2b44baa6d731b93a558ec43` |
| Last SDK change in VCW | `d349922c346f4346885bf11b3ea654ba94d5794e` |
| Copied on              | 2026-12-07                                 |

## Rules

- Never edit the copied files here, `src/` included. Prettier and ESLint skip `src/` so its formatting stays VCW's.
- `npm run sdk:diff` compares this folder with VCW's committed copy (HEAD, or `--ref <ref>`) and fails on any
  difference. When VCW's SDK changes, copy its files again with `git -C <VCW> show <commit>:packages/sdk/<file>` and
  update the table above.
- What we add to the contract (such as the `panel` plugin kind) goes in `additions/`, its own workspace package
  (`@casino/sdk-additions`, since VCW's `package.json` exports only the SDK's root), which is linted and formatted
  like the rest of the repository, and is proposed to VCW. Once VCW has it, it moves out of `additions/` with the next
  copy.

## Additions

| File                 | What                                                                                                                                                   | Why                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `additions/panel.ts` | `PanelProps`: what a host passes a game's 2D panel                                                                                                     | VCW has no panel contract yet; panels written to it mount in game-demos' host and VCW's rail unchanged                   |
| `additions/panel.ts` | `PanelAssets` (`PanelProps.assets`): the game's files, resolved for the table's skin (art by slot, sounds by cue, a streaming URL or the bytes by key) | VCW's skins are interface-only; ours carry art and sound, so the host resolves a skin's files and the panel asks by slot |
