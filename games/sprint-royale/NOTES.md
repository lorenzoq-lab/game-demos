# sprint-royale: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## From slots-demo

Moved over from slots-demo in phase 5, at `/sprint-royale/`: a sports-themed video slot (five reels, three rows, three
fixed paylines) with Wild, Scatter (Free Spins, with retriggers) and Bonus (the Sprint Finish pick), Lina and Hanea
beside the cabinet, and a mock chat. Two tables, `sprint-royale-1` and `sprint-royale-2`, of six machines each. The
game logic and the look are slots-demo's; what changed is where things run. Its rules, pay table, RTP (worked out
exactly in `rules/rtp.ts`) and the RTP's levers are in its document,
[GAME.md](GAME.md).

| From slots-demo                                              | Becomes                                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Browser engine (`slot-engine.ts`, `bonus-engine.ts`, config) | `rules/slots.ts` (draws, wins, the bonus board) and `rules/engine.ts` (seats, spins, Free Spins, the bonus queue), with Vitest        |
| A controller that drew and paid in the browser               | `web/controller.ts`: sends intents, animates the spin the server drew, and sends `settle` when the reels land                         |
| Dollars and cents                                            | Whole chips, 1 chip = 1 cent: bets from 100, starting at 200, steps 100 to 10,000, and no decimal point anywhere                      |
| `next/image`, `next/font`, `useSearchParams`                 | Plain `<img>` from preloaded keys, fonts loaded with `FontFace` from asset keys, `window.location` (the game package imports no Next) |
| Files under `public/assets/sprint-royale/`                   | 200 asset keys (`assets/keys.ts`): 170 sprites and 16 sound cues (`assets/files.ts`, preloaded), the atlases and fonts read by key    |
| Colours in Tailwind classes and CSS                          | 103 colour slots in the default skin, used as `var(--game-<slot>)`; the stylesheet is scoped to the panel's root                      |
| English strings in the components                            | `t()`, with every string under `sprint-royale.*` in `i18n/en_US.ts`                                                                   |

- **The server deals:** `spin` takes the Total Bet (`chipsCommitted`) and draws the grid; a qualifying spin's Sprint
  Finish board is shuffled on the server too. Nothing is paid until the panel's reels land and it sends `settle` (`chipsPaid`). A spin nobody settles is
  paid by `tick` after 30 s, and a panel that opens on an unpaid spin settles it unseen. Free Spins cost nothing and
  run with the triggering bet locked. The Sprint Finish board stays on the server: `pick` (the flag's index as the
  `spot`) reveals one reward, already paid; `continue` closes a finished board. `leave` pays everything still owed
  (an unsettled spin, the Free Spins left, unpicked flags), so the service can always stand up an absent player.
- **No refund on unmount, no retry buttons:** slots-demo refunded a spin abandoned mid-air and had "Retry Bonus" and
  "Retry Free Spins" for a browser engine that could fail. With the server holding the spin, neither is needed. A
  step lost on the way is asked again by itself: a settle while the views still show its spin unpaid, and a Free
  Spin or the closing `continue` while Free Spins wait on nothing (`timing.retryMs`, 2 s).
- **The panel sits down by itself:** there is no seat screen; the panel takes the free seat as it opens, and says so
  when a table is full. A refused seat shows the reason, with "Take a machine" to ask again; refusals while seated
  show over the machine (`PanelProps.error`).
- **Audio is Ogg only:** the sound cues are slots-demo's `.ogg` files; its MP3 and WAV fallbacks are not keys, so a
  browser that can't decode Ogg (older Safari) plays no sound and the game goes on ("Left to do").
- **Characters:** the sprite-sheet animation as in slots-demo (the sheets are sprites, their atlas JSON is read by
  key with `bytes()`); the expression preloads it used for a second static pose are dropped, being unused by its own
  playback.
- **Chat:** Trackside Chat is slots-demo's local mock, kept as a mock (owner's choice): nothing is sent anywhere, and
  its wording says so. A real chat would replace `web/chat/mock.ts` with a transport.
- **Development previews:** `?state=<id>` (and the DEV button) shows each overlay, and `?chat=<scenario>` each chat
  state, in development builds only; they change what is drawn, never the table.
- **Settings:** the Settings button does nothing, as in slots-demo.
- **Sources:** `assets/src/` (slots-demo's public files: 200 files, 47 MB) in `src.dvc`, pushed to the drive (ARCHITECTURE.md,
  section 9). `woff` was added to the asset types for the chat's Open Sans.

## What has run

`npm run check` (the slot maths, the engine, the keys, the panel in jsdom, and the panel's controller against the real
engine through a paid spin, a whole Free Spins feature and a Sprint Finish), and the browser at 1024×768 on a desktop.
In development: the table, a paid spin and its settle, five autoplay spins in Turbo with the balance matching the
host's, each overlay through the preview, the Paytable and Game Information, Autoplay, the chat with its fonts, and
sound ready; no console errors and no media misses. In a production build (`npm run build`, `npm start`): the same
styles, no DEV button, `?state=` and `?chat=` ignored, and a live Sprint Finish from autoplay (three picks, the balance
matching the host's, Continue back to the base game). Not tried: a live Free Spins round in the browser (the controller
test plays one), a phone, Safari, and a second player at the table.

## Left to do

- Play a live Free Spins round in the browser (the controller test and the preview cover it; a live Sprint Finish
  has run), and try a phone, Safari and two players at one table.
- Add MP3 copies of the sound cues for browsers without Ogg (slots-demo had them; they would be new keys and a
  second source per cue, which `assets/files.ts` doesn't express yet).
- Its RTP is far below a casino slot's ([GAME.md](GAME.md), section 5): slots-demo's temporary demo maths, ported as
  they are. The owner decides the target RTP; section 6 of the same document prices each lever.
- Trackside Chat is a mock: a real one needs a chat backend, which is a VCW question.
- `npm run assets:pull -- sprint-royale` on another machine, once `src.dvc` is committed.
