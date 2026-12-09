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
| Files under `public/assets/sprint-royale/`                   | 227 asset keys (`assets/keys.ts`): 178 sprites and 17 sound cues (`assets/files.ts`, preloaded), the atlases, fonts and videos by key |
| Colours in Tailwind classes and CSS                          | 225 colour slots in the default skin, used as `var(--game-<slot>)`; the stylesheets are scoped to the panel's root                    |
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
- **Practice table:** the tutorial and the testing tool play on a practice table in the browser (`web/practice.ts`):
  the game's own rules (`rules/engine.ts`) on prearranged boards (`web/scripts.ts`), with a practice balance of
  999,999,999 chips. The panel's controller drives it exactly as it drives the table, through the same actions and
  views; the real table's controller waits, untouched, and no chips move. The Free Spins lesson's SKIP ends the
  feature on the practice table between two spins (`endFreeSpins`), which the real table has no step for.
- **Development tools:** the DEV button (development builds only) opens slots-demo's testing tool: each scenario,
  the feature showcase, replay, reset and exit, on the practice table. It replaces the old `?state=<id>` previews.
  `?chat=<scenario>` still shows each chat state in development builds.
- **Settings:** the Settings button does nothing, as in slots-demo.
- **Sources:** `assets/src/` (slots-demo's public files: 235 files, 179 MB) in `src.dvc` (ARCHITECTURE.md, section
  9). All of them are pushed to the drive.
  `woff` was added to the asset types for the chat's Open Sans. The four sound cues slots-demo replaced, and the
  winning state's composites the `development` update dropped, keep their sources there; they are no longer keys.

## From slots-demo's development branch

Brought up to slots-demo `development` at `2bdf6c3` (from `master`), keeping the logic and look:

- **Welcome screen:** the logo, the tagline and PLAY over the stadium. The stage is prepared behind it from the
  page's load; Play starts the sound (`deferPlayback`, `startFromGesture`) and opens the game once every file the
  first screen asked for has arrived from the host and its pictures have decoded (`web/entry.ts`), with Retry on an
  asset problem or after 15 s. Slots-demo decoded the images already in its page; here the files come from the host
  as they load, so the panel first waits for the ones its first screen asked `art()` for. The character sheets are
  left out of that wait, as slots-demo's image-only check leaves them out: the portraits stand in until they load.
- **Tutorial:** eight lessons on the practice table (above), with the controls they teach outlined, the paylines
  traced, and the Spin, bet and Autoplay controls held to the lesson.
- **Effects and features:** the three-reel impact, payline ribbons and payouts, the long-payline halo and bolt, the
  reworked Free Spins bar and Sprint Finish board, the cabinet's win videos and the coin shower.
- **Audio:** the new cues (`music-main-loop-v2`, `three-match`, `four-five-match`, `coins`, `big-win-v2`), prefetching,
  landing cues only once a reel shows, and a reset between sessions. Slots-demo's tutorial reports a "skipped" Free
  Spins phase; here the controller reports "skipped" when a feature ends before it completed, and the music returns
  to the main loop once, as there (`web/audio/game-audio.test.ts`).
- **Characters:** the single animation per state, preloaded at low priority in order of need.
- **Preload order:** the host asks for every preloaded key at once, in the list's order, so the character sheets
  (about 59 MB of the 175 MB) go last, behind the first screen and the sounds.

## What has run

`npm run check` (the slot maths, the engine, the keys, the panel in jsdom with its welcome screen and tutorial, the
practice table's scripts through the rules, the controller against the real engine and the practice table: a paid
spin, a whole Free Spins feature, the tutorial's SKIP and a Sprint Finish, and the audio session against a recording
adapter: silent until Play, and the music after a completed or skipped feature). Slots-demo's other audio tests (about
thirty: muting, hidden tabs, blocked autoplay, failures, disposal) are not ported. All passed but `sdk:diff`, which `check` then
included: VCW's own checkout had moved past our copy of `packages/sdk` (not this game's change).

In the browser at 1280×720, development build, after the update to slots-demo `development`: the welcome screen, Play,
and the game staying open past the 15-second limit; a real spin (10,000 − 200 + 67 = 9,867); the whole tutorial on the
practice table (the bet lesson at 300, the no-win spin, the 3-match example paying 200, the Wild, Free Spins with SKIP
after the first, Sprint Finish revealing 1×, 3× and 5× for 900, Finish Tutorial), then the real table back as it was
(9,867, the bet 200, the last win 67) with focus on the tutorial button; the testing tool's Big Win (a 30,000 bet,
1,500,000 won, the coin shower) and Exit Test back to the real table; the welcome screen and the tutorial at 375×812.
No media misses. Sound: "awaiting interaction" behind the welcome screen, on after Play, and no console errors through a
spin with it on (listened to by no one). In a production build (`npm run build`, `npm start`): the same entry, no DEV button, a real spin
(10,000 → 9,800), and the tutorial opened and closed with the balance unchanged. Not tried: the testing tool's Next,
Replay, Reset and feature showcase; SKIP pressed while a free spin is in the air; a cold or slow first load against
the 15-second limit; the Free Spins and Sprint Finish lessons at a phone size; a phone itself, Safari, and a second
player at a table.

## Left to do

- Play a live Free Spins round on the real table in the browser (the controller test covers it, and the tutorial's
  practice round has run), and try a phone, Safari and two players at one table.
- Add MP3 copies of the sound cues for browsers without Ogg (slots-demo had them; they would be new keys and a
  second source per cue, which `assets/files.ts` doesn't express yet).
- Its RTP is far below a casino slot's ([GAME.md](GAME.md), section 5): slots-demo's temporary demo maths, ported as
  they are. The owner decides the target RTP; section 6 of the same document prices each lever.
- Trackside Chat is a mock: a real one needs a chat backend, which is a VCW question.
- `npm run assets:pull -- sprint-royale` on another machine, once `src.dvc` is committed.
- Retry on the welcome screen starts the wait again, but when the host itself reports a problem it never asks for
  the files again, so Retry can't clear it; that needs the host to refetch (a framework question).
- Port slots-demo's remaining audio tests, and play the sound by ear.
