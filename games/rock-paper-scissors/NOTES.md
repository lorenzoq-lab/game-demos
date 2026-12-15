# rock-paper-scissors: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## Where it comes from

Ported from the Rock Paper Scissors prototype (`rock-paper-scissors-lorenzo-dev`): a pnpm monorepo with a Fastify and
WebSocket server, Postgres accounts and a double-entry ledger, matchmaking queues, lobbies and challenges, and a "vs AI"
mode.

- **Rules:** `packages/game-core` (`match.ts`, `rules.ts`, `rng.ts`) came over unchanged (but for the held reveal, below) as `rules/match.ts` and
  `rules/cards.ts`, with their unit tests (`match.test.ts`, `cards.test.ts`). The match keeps its last reveal in its
  state (`lastRound`), since pages poll instead of receiving events.
- **The held reveal** is the one change to the prototype's rules, at the user's request, 2026-12-11. Once both players
  have locked in, the round resolves a second after the second pick (`ROUND_LOCKED_MS`; the match's `lockedMs`)
  instead of at once, or at the round's own end if less than a second is left. So a player who picks after the other
  doesn't see both cards turn the instant they click. The table's clock resolves it, as it does a timed-out round.
  The prototype's match tests still run with its instant reveal (`lockedMs: 0`), and the hold has its own.
- **Money:** dollars became play chips, 1 cent to 1 chip: the $5, $10 and $15 queues are 500, 1,000 and 1,500 chips,
  challenges $1 to $50 are 100 to 5,000 chips, and the $1 to $10 AI wager is 100 to 1,000 chips. Guests start with the
  framework's 10,000 chips.
- **Matchmaking:** the server's queues became the quick-match table, a 16-seat table whose engine keeps a queue per
  stake and pairs players as the server did.
- **Lobbies and challenges:** the prototype made lobbies on demand; the framework has fixed tables, so the game has
  three 8-seat lobby tables. A lobby's link is its invite, as before. Challenges keep their rules: stake, 3 to 5
  hearts, 30 seconds to answer.
- **Several matches per table:** the engine runs any number of matches at a table at once (`games`), each with its own
  clock, so a lobby or the quick-match table can host many.
- **vs AI:** the server's AI opponent (a bot account with a timer) became the table engine's own: the AI picks in
  `tick`, `AI_THINK_MS` into each round. The framework's table service does not run house players.
- **Accounts:** sign-up became a guest profile at the table: a random name and avatar ("Play as guest", then "Sign up
  (guest account)"), with the prototype's username rules. The page remembers it for the tab's next table. The
  framework's own guest session (and its name) is untouched.
- **Realtime:** WebSocket events became the framework's polling; a reveal can show up to a second late.

## The Bato Bato Pick look

The game is shown as Bato Bato Pick, after a design mockup (kept in DVC as
`assets/src/bato-bato-pick/source/mockup.webp`): rock, paper and scissors are fought by the Tikbalang (bato), the
Manananggal (papel) and the Aswang (gunting); the rules and the code's names are unchanged.

- **The art:** the background is the designer's own picture of the village at night, without the interface
  (`art/scene.webp`, 2000 by 1125), used whole, byte for byte. The rest is only what the mockup shows whole, lifted,
  never painted in or regenerated: the two card backs, VS in its flames, the fighters' portraits, the hand
  pictograms, the history heads (the Manananggal's from her portrait: the mockup's history shows another creature),
  the coin stack, the candles, and the props on the ground (the coins on the left, the coins and the skull on the
  right), faded all round. That's 18 files in `assets/src/bato-bato-pick/art/` (476 KB, 363 KB of it the background),
  listed in `assets/files.ts`, cut by `assets/src/bato-bato-pick/source/slice.cjs.txt` (a Node script using the repo's
  `sharp`; run it from `source/` with `SHARP` set to the absolute path of `node_modules/sharp`, as
  `node - mockup.webp .. < slice.cjs.txt`).
- **The title plaque's ember cracks** are the designer's own overlay (`source/plaque-cracks.webp`, 2000 by 402,
  transparent round the cracks), drawn over the plaque at twice its desktop size: a crack down each end and along the
  bottom, a gold glyph and a few embers. `source/cut-cracks.cjs.txt` (run as `slice.cjs.txt` is, with
  `node - plaque-cracks.webp .. < cut-cracks.cjs.txt`) cuts it, unchanged, into its two ends,
  `art/plaque-cracks-left.webp` and `art/plaque-cracks-right.webp` (500 and 480 by 224, 40 KB together), each the
  plaque's full height from its outer edge. The panel pins each to its corner at the plaque's height, as drawn, and
  shrinks it into the lower corner where the plaque is narrow (at most 30% of its width each). They replaced the drawn
  cracks and the runes in the plaque's lower corners at the user's request, 2026-12-11: the overlay's gold glyphs
  land where the runes were. They lie inside the glass, also at the user's request: the plaque's glass is two coats,
  a base under the cracks (with the backdrop blur) and a dark gradient over them, darker towards the foot, so they glow
  from within; together the coats are as dark as the one coat was (72% at the top to 84% at the foot).
- **The Place Bet button** is the designer's own three layers of it, each 2000 by 681 with the button in the same
  place: the amber onyx (`source/place-bet-face.webp`), its bronze frame (`source/place-bet-frame.webp`) and the gold
  runes on the frame's corners (`source/place-bet-runes.webp`). `source/cut-place-bet.cjs.txt` (run as `slice.cjs.txt`
  is, with `node - .. < cut-place-bet.cjs.txt`) crops all three to the button's box and halves them, otherwise
  unchanged and still in register: `art/place-bet-face.webp`, `art/place-bet-frame.webp` and
  `art/place-bet-runes.webp` (840 by 297, 108 KB together). The panel stacks them over the whole button, which keeps
  the design's proportions at every size (96 to 112 pixels tall, by the screen's width). It sits beside the bet bar on
  a laptop, as in the mockup, and centred under it on a tablet or a phone; before, it took a third of the row, or the
  whole width under the bar. Between the onyx and the frame, the stone is lit from within in CSS, matched to the
  user's crop of the mockup: golden over the lettering, orange under it, dark brown at the ends, with a glowing line
  where the frame meets it. The label is sized by the button, so the longest, Stop looking, fits the onyx. The layers
  replaced the drawn molten Place Bet, with its drawn runes and cracks, at the user's request, 2026-12-11. At the same
  request, the quick-match table's button now says Place bet, as the AI's does; it said Find match.
- **Drawn in CSS and SVG** (`web/look.tsx`), from the skin's colour slots, so they stay sharp at any size: the smoked
  liquid glass of the boards, the balance, the fighters' cards and the dialogs (a light 5px backdrop blur and a thin
  smoke tint, so the night shows through clearly; a sheen; soft edges from an inner rim of light, not a hard outline;
  a faint steel bevel, gold when lit; made clearer and softer-edged at the user's request, 2026-12-11). The title
  plaque, the High Stakes Duel ribbon and the bet bar are slightly see-through obsidian glass with the same light blur
  (the bar first ten points more opaque, as it carries the controls, then as clear as the ribbon, at the user's
  request; their drop shadow is on the steel rim alone, because a
  shadow filter on the whole shape would hide the night from the glass) at the user's request, 2026-12-11. The
  plaque's glass has a slight reflection over everything but its lettering, a soft glare in its top left corner
  matched to the user's reference picture (as bright there, about a fifth of the way across and a third of the way
  down, and gone by a quarter across and half way down). Also drawn: the title plaque's cut corners, the steel
  ribbons, the outcome badges, the bronze-ringed domes, the embossed chips, the light inside the Place Bet's onyx, the
  timer's gold fill, and the filigree corners and gold rules.
- **The fighters' cards** keep the portraits whole, with the panel's own hand badge laid over the mockup's (opaque, so
  its words are the panel's text); a card face up in the arena shows the portrait without that quarter. They are in
  the mockup's order: Aswang, Manananggal, Tikbalang.
- **The background drifts with the cursor**: the village (with its coins and skull) moves a little against it, up to
  14 pixels across and 9 up or down, easing after it, enlarged by 4% so its edges never show. A **Settings** plate of
  liquid glass, at the top right between the table's name and Leave seat, opens a pane of the same glass with a
  switch for it. The choice is kept in this browser (local storage); until a player chooses, the background moves,
  unless their system asks for reduced motion. Added at the user's request, 2026-12-11. Leave seat, below it, is a
  plate of the same liquid glass (it was stone), also at the user's request.
- **The arena's cards turn over** on their upright axis, in perspective, in 0.7 seconds: face up when a player picks
  and when the round is revealed, face down again when the next round opens (no turn for those who ask for reduced
  motion). The fighter stays on the face while the card turns back. Added at the user's request, 2026-12-11.
- **The timer bar over the fighters** carries the round's line (the countdown, the outcome, what to do next); the round
  and the pot sit under VS. It is the user's own bar (2026-12-11): their reference picture
  (`source/timer-reference.png`) and layers, each 2000 by 857 but the cracks: a stone frame with pointed ends
  (`source/timer-frame.webp`), a gold fill (`source/timer-fill.webp`), glowing cracks (`source/timer-cracks.webp`, a
  1500 by 643 strip), embers at both ends (`source/timer-embers.webp`, no longer shown), a burning edge
  (`source/timer-edge.webp`, 2000 by 1125) and floating motes (`source/timer-motes.webp`), with a second reference
  of the bar draining (`source/timer-reference-drain.png`). `source/cut-timer.cjs.txt` (run as
  `slice.cjs.txt` is, with `node - .. < cut-timer.cjs.txt`) cuts the frame to the bar, the cracks' band, the edge round
  its line and each cluster of embers and motes on its own, and halves them (`art/timer-*.webp`). The frame's pointed ends are kept
  whole and its middle stretches (a CSS border image), so the bar fits any width at 52 or 60 pixels tall. The fill is
  drawn in CSS in the layer's own colours (three new colour slots: `timer`, `timer-hot`, `timer-shine`), so it can
  burn down: as the round's time runs out it shrinks from the right towards its left end, as in the user's
  reference, cut straight across by the designer's burning edge, which flickers in a hot halo, over a groove of dark
  glass. The motes float and flicker at both ends, the right-hand cluster about the burning edge as it goes; the
  motion stops for those who ask for reduced motion. The bar is liquid glass, at the user's request: the groove is the
  boards' clear glass (light blur, thin smoke, a sheen), the gold fill slightly see-through (86%) and the stone frame a
  touch so (90%). Ember particles drawn in CSS (glowing sparks in the timer's colours) rise off it and fade as they
  climb: a quick stream off the burning edge while it burns, and a sparse, slow drift off the gold; at the user's
  request, and still for those who ask for reduced motion. (First, at the user's request, it burnt from both ends, with
  the embers on its edges.) It is full between a match's rounds. When no match is running (before one, or once it has ended), the gold and all its light fade out over 0.7 seconds, leaving the bar grey liquid glass, and fade back in when a match starts (at the user's request, 2026-12-11). It replaced the drawn steel tab at the user's request.
- **The lettering** is Cinzel, which the site already loads, for titles, names, buttons and badges, and the system's
  book serif (Palatino) for the rest.
- **Amounts** are chips, not the mockup's dollars: the repo plays for chips only. The balance shows the amount alone,
  with two decimals (10,000.00), at the user's request, 2026-12-11. Its box is sized by its column, so the longest
  balance, 999,999,999.00, fits whole at any width. On a phone, the table's name and Leave seat beside it take only
  the room they need.
- **The background** fills the window whatever its shape: cropped at the edges, never stretched, centred, and it
  stays put while the page scrolls. The coins and the skull are placed on the picture's own grid (where the mockup
  has them), so they stay on the same spot of its ground at any size; on a phone they are cropped away with the
  picture's sides. Lettering straight on the picture (the table's name, the round and pot under VS) has a soft dark
  halo, so it reads where the moon falls behind it. While the picture loads, a CSS gradient of the night stands in.
  The roots and moss are in the picture, not on the frames, as in the mockup.
- **The page is wider** (up to 96rem, from 80rem), so the fighters' cards can be read on a laptop; the columns keep
  their proportions.
- **Before the designer's background,** this look drew the sky in CSS and laid over it the canopy, the two huts and
  the ground cut from the mockup, which looked patched; those cuts (`scene-*.webp`) stay in the sources, unused.
- **Before it:** the Elements Duel look (fire, water and grass; its 15 files stay in `assets/src/art/` and
  `assets/src/source/`, unused), and an unfinished casino re-skin that was dropped, kept outside the repo in the
  prototype's `archive/aswang-bawang-tikbalang`.

## The Deep Waters look

- **Deep Waters** (2026-12-14, at the user's request; `skins/deep-waters.ts`): the duel under the sea, after the
  designer's Deep Waters cards (Karagatan). It is a skin, so the layout and the rules are the village's: the Bakunawa
  plays bato, the Sirena papel and the Siyokoy gunting, named in the skin's wording (the cards, the hands' notes, the
  brand's cast and tagline, the payouts' cycle). The glass is deep navy in slate-teal frames, the lettering stays
  gold, and what burned in the village (the embers, the Place Bet's onyx, the timer's fuse) glows cyan.
- **Its pictures** (`assets/files.ts`, `DEEP_WATERS`; swapped in for the village's by the skin) are cut by
  `assets/src/deep-waters/source/cut.cjs.txt` from the designer's two pictures beside it: the underwater background
  (2830x1440, its middle cropped to 16:9) and the three cards. The cards' paintings are tall and the fighters' strips
  wide, so each strip keeps a band across its painting sharp on the left and fills the right, under the hand badge,
  with the painting blurred. The heads are circles cut from the paintings. The card backs, VS, the plaque's cracks,
  the Place Bet's onyx, the timer's cracks, edge and motes and the candles are the village's, turned from ember to
  cyan (only their bright, warm, saturated pixels, so bronze and stone stay).
- **The backgrounds are each tier's, not the skin's** (2026-12-14, at the user's request): the panel draws the
  village's or the sea's (`scene`, `sceneSea`, both preloaded on every table) by the tier it shows, so Roster Select
  can show the selected roster's background at any table, fading from one to the other as the player selects, and
  the table's own once they're in. The village's coins and skull stand only on the village's ground; the sea floor
  has its own chests and coins. Both backgrounds load at every table (about 530 KB together).
- **Roster Select** draws each creature by its own 4:5 portrait (`roster-*.webp`) and names it by its own key, so a
  skin that swaps the fighters leaves the roster alone.
- **Its tables** (2026-12-14, at the user's request; `rules/tables.ts`): one of each kind, in the skin, with `water`
  in their ids (`rock-paper-scissors-quick-water-1`, `-lobby-water-1`, `-ai-water-1`). They play exactly as the
  village's: the stake ranges on Roster Select are still labels. The hub still joins the village's quick match first.
- **Getting there:** Roster Select knows the tier of the table it is at from its id (`tierOf`), and comes with it
  selected. Locking that tier in opens its seat page as before; locking the other asks the host to open that tier's
  table of the same kind (`tableFor`, through `PanelProps.openTable`, a framework change of its own:
  `framework/panel-open-table`). The table chosen is kept in the tab's session storage over the move, so the player
  goes straight to its seat page there, once; a reload there starts on the roster again. Where a host can't move the
  player (no `openTable`, as in VCW until it takes the change), the other tier shows as coming soon.

- **Lock Selection & Enter burns in the selected roster's glow** (2026-12-14, at the user's request): the button is
  the Place Bet's, so it takes the selected tier's onyx and colours as the background does. Each tier's Place Bet onyx
  (`placeBetFace`, `placeBetFaceSea`, `placeBetFaceHex`) is drawn by tier, not swapped by its skin, and each tier's
  glow (ember and molten) is one list, `skins/glows.ts`: its skin sets it as its own slots, and the default skin sets
  every tier's as `<tier>-ember`, `<tier>-molten` and so on, which the button takes in place of the table's.

## The Nightmares & Hexes look

- **Nightmares & Hexes** (2026-12-14, at the user's request; `skins/nightmares-hexes.ts`): the duel under a blood
  moon, after the designer's Nightmares & Hexes cards (Kadiliman), made as Deep Waters was. The Sarangay plays bato,
  the Batibat papel and the Sigbin gunting, named in the skin's wording. The glass is a bruised plum in slate-violet
  frames, the lettering stays gold, and what burned in the village glows the moon's crimson.
- **Its pictures** (`NIGHTMARES_HEXES`, swapped in for the village's by the skin; `sceneHex`, its background, drawn by
  tier) are cut by `assets/src/nightmares-hexes/source/cut.cjs.txt` (Deep Waters' script with this tier's crops
  and hue) from the designer's background (2000x1125, used whole) and cards. The village's glowing pieces turn from
  ember orange to crimson.
- **Its tables:** one of each kind with `hex` in their ids (`rock-paper-scissors-quick-hex-1`, `-lobby-hex-1`,
  `-ai-hex-1`), in the skin, playing the village's rules; its roster card opens them as Deep Waters' does.
  `files.ts` now builds each tier's swaps from one list (`inPlaceOfVillage`), and `rules/tables.ts` its tables.

## The Visayan Terrors look

- **Visayan Terrors** (2026-12-14, at the user's request; `skins/visayan-terrors.ts`): the duel in the jungle, after
  the designer's Visayan Terrors cards (Kabisayaan), made as the other two. The Bungisngis plays bato, the
  Mangkukulam papel and the Wakwak gunting. The glass is a dark hardwood in bronze-brown frames, as the cards are, the
  lettering stays gold, and what burned in the village glows emerald (the jungle's fireflies, the Mangkukulam's
  charms). Its pictures (`VISAYAN_TERRORS`, `sceneVisayan`, `placeBetFaceVisayan`) are cut by
  `assets/src/visayan-terrors/source/cut.cjs.txt` from the designer's jungle (2000x1125, whole) and cards; its
  glow is in `skins/glows.ts`; its tables have `visayan` in their ids. Every roster is open now: none is coming
  soon.
- **Preloading:** every table now loads all five backgrounds and onyxes, so Roster Select can show any (about
  1.5 MB of the game's 3.1 MB of art). Loading the other tiers' after the first screen would trim a table's first load.

- **Each roster's stakes stand out** (2026-12-14, at the user's request): beside its place name, a badge in the
  roster's own glow (its ember lettering, glowing, on its molten; the `<tier>-*` glow slots every skin carries),
  in amounts with two decimals: "<500.00", "500.00–1,500.00", up to "6,000.00+". The rules hold every
  table to them (below).

## Each roster's stakes, held

- **The rosters' stakes are rules now** (2026-12-14, at the user's request; `TIER_STAKES`, rules/tables.ts): every
  table takes wagers, challenge stakes (to a player or the seated AI) and quick-match queues only within its roster's
  range, as Roster Select labels it. The village 100 to 400 (under 500), Deep Waters 500 to 1,500, Nightmares & Hexes
  1,500 to 3,000 (steps of 100), Visayan Terrors 3,000 to 6,000 and Visayan Pantheon 6,000 and up with no limit
  (steps of 500); each quick match queues at three stakes within its range. A stake outside is refused with the range.
  Before, every table took the prototype's: quick match 500, 1,000 and 1,500; challenges 100 to 5,000; the AI 100 to
  1,000; so the village's tables now take far less, and its quick match no longer has the prototype's queues (Deep
  Waters has them). The payouts and the RTP are unchanged (100%); the largest return where there is a limit is now
  12,000 chips (Visayan Terrors), and Kaptan's Court has none.
- **The panel** gets each table's limits in its view, as before. A limit of null (Kaptan's Court) is offered up to the
  player's chips (`web/stakes.ts`), so the bet bar's More and the challenge slider have an end; the AI tables' chips
  spread evenly over the range in its steps.
- The engine's mechanics tests play at Deep Waters' tables, whose stakes are the prototype's; "each roster's stakes"
  checks every roster's ends.

## The Visayan Pantheon look

- **Visayan Pantheon** (2026-12-14, at the user's request; `skins/visayan-pantheon.ts`): a fifth roster, the gods,
  after the designer's Visayan Pantheon cards (Kaptan's Court), made as the others. Kaptan plays bato, Magwayen papel
  and Sidapa gunting. The glass is storm slate in silvered frames, the lettering stays gold, and what burned in the
  village glows the storm's violet (Sidapa's spirit fires in the background). Its pictures (`VISAYAN_PANTHEON`,
  `scenePantheon`, `placeBetFacePantheon`) are cut by `assets/src/visayan-pantheon/source/cut.cjs.txt` from the
  designer's stormy coast (2000x1125, whole) and cards; its tables have `pantheon` in their ids.
- **On Roster Select** it is framed like the others, in its own slate (`pantheon`, `pantheon-deep`), not the
  mockup's gold (at the user's word), and labelled "Kaptan's Court · 6,000+": no upper limit
  (`roster.stakes.over`; `max` is null). Four rosters to a row at most, the short last row centred, so the gods
  stand alone, centred, under the other four on a wide screen.

## New at the table

- **The resident AI** (2026-12-11, at the user's request, for playtests): the AI sits in the last seat of the
  quick-match table and of each lobby, shown as the Dealer, "Takes any challenge". It is challenged like a player, at
  a stake and hearts of the challenger's choosing, accepts at once (the challenge starts the match), and plays as at
  the AI's tables: it picks at random a moment into each round, and the house matches the stake. It plays any number of
  challengers at once and never leaves. Its seat holds `@ai` (`RESIDENT_AI`), which no guest's id can be; the
  game leaves it out of the players it gives the service (`players`), so the service never stands it up or names it.
- **Game History** lists the match's resolved rounds, which the engine keeps (`Game.rounds`).
- **Challenges at the quick-match table** (not in the prototype): any seated player can be challenged there,
  including one waiting in the queue, whose stake shows on hovering their seat; accepting leaves the queue. The
  seats sit below the bet bar, so the stakes come first.
- **The seat page:** after Roster Select, a visitor sees a page to take a seat (the table's seats, the guest
  sign-up, and the payouts beside them); the game opens once they're seated.
- **Roster Select** (2026-12-13, at the user's request, interface first; `web/RosterSelect.tsx`): what a visitor sees
  first on picking the game from the hub, after the designer's roster mockup (eight tables in two rows; the target is
  four, the top row of creatures). Forest & Shadows (Baryo Night) is today's table, with today's trio (Tikbalang
  bato, Manananggal papel, Aswang gunting) and portraits; Deep Waters, Nightmares & Hexes and Visayan Terrors are
  shown as coming soon, Deep Waters with its trio's portraits (the Deep Waters look), the last two with each
  creature's initial standing in for its portrait (the mockup's pictures are too small to cut). Each table's stake range is the mockup's, in chips, as a label only: the rules don't use it yet. Sort by
  stakes and the filter (all or open) work; the tabs and the pager show the mockup's, with one page. Deep Waters has
  opened since (the Deep Waters look, above). Lock Selection
  & Enter opens the seat page of the table the hub joined, and Rosters goes back (named Tables until 2026-12-14; the
  first tab reads All rosters). It lives in the panel, so the hub
  and its routing are unchanged, and it shows again on a reload unless the visitor is seated. Each table's frame
  colour is a skin slot (`forest`, `water`, `hex`, `visayan`, each with `-deep`).
- **Sounds** (2026-12-14, at the user's request; `web/sound.ts`): made in the browser with the Web Audio API, not
  played from files, as the game has no sound files yet. Every button toks like wood; Place Bet, Lock Selection & Enter
  and the sign-up's confirm thump like stone with a bronze ring; a card played swishes. The round's timer ticks each
  whole second while it runs and tocks, deeper, in its last three. A revealed round rings bronze bells, rising when it's
  won, falling with a thud when it's lost, level on a tie. A match won plays a kulintang run with coins, a match lost a
  low agung gong, a refund two level bells; the match's end plays alone, over its last round's. Nothing plays for
  what stood when the page opened, or for a match only watched. Settings has a Sound switch (on until the player
  turns it off, kept in this browser; named Sound effects since the music came). Designer files could replace any cue
  later as asset keys.
- **Music** (2026-12-15, at the user's request; `web/music.ts`): the user's two songs, "Beneath the Velvet Tide"
  (`music/beneath-the-velvet-tide.mp3`, 4.1 MB, 2 min 58 s) then "After the Final Hand" (`music/after-the-final-hand.mp3`,
  4.1 MB), play one after the other, round again, while the table is open. The playlist (`MUSIC` in
  `assets/files.ts`) plays its songs in order, round again after the last, so another song is one more line there and
  its file under `assets/src/music/`. A song streams from its key (`assets.url`, not preloaded) through an `<audio>`
  element routed through Web Audio, so its volume can be set on iOS too; it starts on the page's first click or key
  press, as browsers require. Settings has a Music bar (0 to 100, half until the player sets it, heard as even steps),
  and a mute button beside the Settings plate silences the music and the sound effects; both are kept in this browser.
  Opening another roster's table starts the song again from its beginning (the panel opens afresh).

## Left out

- **Real accounts, match history and leaderboards:** the framework has guests only, and keeps nothing across restarts.
- **Lobbies made on demand** (with a name and a shareable code): fixed tables stand in for them. Rooms made at run
  time would be a framework change.
- **The property tests** (`match.property.test.ts`): they need `fast-check`, which the repo doesn't have; adding it is
  a dependency change.

## What has run

- The rules' tests, the table's tests and the panel's tests (`npm run check`).
- Played in the browser on the dev server, between two guests (before the Elements Duel look): guest sign-up; a lobby
  challenge sent from the player card, declined (stake refunded) and accepted, and one played to the end (pot paid to
  the winner); two players paired by the quick-match queue (the match started; not played to the end).
- With the Elements Duel look, at 1440 wide and on a phone (375 wide): sign-up at an AI table, bets, rounds won, lost
  and tied, matches played to the end (by forfeit and by hearts), the seat page at each kind of table, and the
  quick-match table's bet bar on a phone.
- With the Bato Bato Pick look, at 1440 wide and on a phone (375 wide): the seat page and sign-up at the AI table, a
  bet placed, rounds lost, won and tied with Game History filling in, the winning card lit and the losing one dimmed,
  and a match played to the end (won); the quick-match table's bet bar and seats; a lobby challenge between two tabs
  (the player card and wager form, the waiting challenge, the prompt, accepted and played to the end, lost). Every
  picture loaded and no media key was missed. Two players were not paired by the queue with this look.
- With the designer's background: the seat page and two matches against the AI played to the end (lost, then won),
  seen at 1280, 1440 and 1920 wide, on a tablet (768 wide) and on a phone (375 wide). Every picture loaded and no
  media key was missed.
- With the clearer glass, the glass plaque, ribbon and bet bar, and the designer's plaque cracks (2026-12-11): the seat
  page and the table's opening screen, seen at 959 and 1600 wide and on a phone (375 wide); both crack pieces loaded
  at the plaque's ends and no media key was missed. No match was played with these changes.
- With the designer's Place Bet layers and the new balance (2026-12-11): seated at the quick-match table, Place bet
  and Stop looking (the queue joined and left), seen at 1301, 1024, 768 and 375 wide; seated at the AI table, Place
  bet. The balance with 999,999,999.00 put in its place was seen at 320, 375, 768, 1024, 1301, 1440 and 1920 wide,
  whole and inside its box at each. Every picture loaded and no media key was missed. No match was played with these
  changes.
- With the cards' turn (2026-12-11): rounds against the AI, the cards turning face down as a match began, then both
  face up at a reveal (seen part way, in perspective, and face up with the winner lit), then down again for the next
  round. Not played to the end; not seen on a phone.
- With the moving background and Settings (2026-12-11), at 1301 wide: the scene drifting with the cursor; the plate
  between the table's name and Leave seat, seated and not; the pane opened, the switch turned off (the scene still,
  and still so after a reload) and on again; the pane closed by Escape and by a click outside. Not seen on a phone.
  The tests' environment has no local storage, so its test checks the switch, not that it's remembered.
- With the held reveal (2026-12-11): a round against the AI, picked after the AI had locked in: the player's own card
  turned up at once, the AI's 1.4 seconds after the click (the second's hold, plus the page's poll). Not tried in a
  two-player match, or with under a second left.
- With the timer bar and the resident AI (2026-12-11), at 1301 wide: matches at the AI table, the bar burning down
  from both ends with the embers on its edges, full at the reveal and at the end (the longest line, a loss by
  forfeit, fits it); at the quick-match table, the Dealer in the last seat before and after sitting, challenged from
  its card at 100 chips: the match started at once and was played to the end, won, paying 200. Every picture loaded
  and no media key was missed. Not seen on a phone, and the AI wasn't tried in a lobby (the tests cover it).
- With the timer burning from the right (2026-12-11), at 1301 wide: rounds at the AI table, the cut seen at 60%, 52%
  and 47%, its edge glowing and the motes drifting. Not seen on a phone.
- With Roster Select (2026-12-13), on the dev server at 1600 wide and on a phone (375 wide): reached from
  `/rock-paper-scissors`; the four tables, the portraits loaded, Lock Selection & Enter to the seat page and Tables
  back. Sort and filter are covered by the panel's tests. No seat was taken and no match played with it.
- With the sounds (2026-12-14), on the dev server at the AI table, by counting the notes the page started (not heard):
  Lock Selection, Play as guest and the sign-up, Place bet, a card picked, the timer's ticks a second apart and its
  last three tocks, a round's bells at each reveal, and a match lost by forfeit ending on the agung gong alone. A match
  won wasn't played (the tests cover its cue), and the Sound switch was tried in the tests only. Not tried on a phone,
  or in Safari.
- With the music (2026-12-15), on the dev server: the song streamed from its key (206) and played, 4.8 s in after Lock
  Selection & Enter opened Deep Waters' table; the mute button and the Settings pane's Music bar shown; no media key
  missed and no console errors. Not heard (the level was not measured), and muting and the bar were tried in the tests
  only. Not tried on a phone, in Safari, or on the Vercel prototype. The second song, added the same day, was checked by its key and the tests (it
  plays once the first ends, about 3 minutes in), not by listening through.

- With Deep Waters (2026-12-14), on the dev server with `?skin=deep-waters` at 1440 wide and on a phone (375 wide):
  Roster Select, the seat page, a guest seat at the AI table, a bet placed and a round played to a tie (the Sirena
  face up, the cyan timer, both heads in Game History). Every picture loaded and no media key was missed. The
  village's look was checked unchanged. No match was played to its end in it, and no lobby or quick match.

- With Deep Waters' tables (2026-12-14), on the dev server at 1440 wide: from `/rock-paper-scissors` (the
  village's quick match), Deep Waters locked in went to `rock-paper-scissors-quick-water-1`, straight to its seat page
  in the sea's look; Tables back showed Deep Waters selected, and Forest & Shadows locked in went back to
  `rock-paper-scissors-quick-1`'s seat page. The AI table in the sea opened on the roster with Deep Waters selected.
  No seat was taken there; the rounds were played at the AI table earlier, with `?skin=`. Not tried on a phone.

- With the backgrounds by tier (2026-12-14), on the dev server at 1440 wide, at the village's quick match: Deep Waters
  selected faded the sea in behind the roster, Forest & Shadows selected faded the village back (seen by the layers'
  opacity: the pane was hidden, so its screenshots lagged), and the Rosters button and All rosters (4) showed. The
  fade's motion itself wasn't watched.

- With Nightmares & Hexes (2026-12-14), on the dev server at about 1150 wide: from the village's AI table, its roster
  card selected faded the blood-moon hamlet in behind the roster, and locking it in went to
  `rock-paper-scissors-ai-hex-1`'s seat page in its look. In a second tab, a guest seat at
  `rock-paper-scissors-quick-hex-1`: the arena, the trio's cards, the crimson Place Bet and timer bar's frame, the
  candles and the payouts' heads drawn; no media key missed, no console errors. No round was played in it.

- With Lock Selection in each roster's glow (2026-12-14), on the dev server at the village's first lobby: Deep Waters
  selected turned it to the sea's teal onyx in cyan, Nightmares & Hexes to the crimson one; the tests check the village's too. The
  Place Bet at a table, now told its tier, wasn't looked at again in the browser.

- With Visayan Terrors (2026-12-14), on the dev server at about 1150 wide: from the village's quick match, its
  roster card selected faded the jungle in and lit Lock Selection emerald, with no roster coming soon; locking it in
  went to `rock-paper-scissors-quick-visayan-1`, where a guest seat showed the arena, the emerald card backs and VS,
  the trio's cards and "Duel of the wilds". No media key missed; the seat was left. No round was played in it.

- With Visayan Pantheon (2026-12-14), on the dev server at 1440 wide: Roster Select showed five rosters, the gods
  centred below, "Kaptan's Court · 6,000+"; selecting it faded the stormy coast in and lit Lock Selection violet;
  locking it in went to `rock-paper-scissors-ai-pantheon-1`, where a guest seat, a 100-chip bet and Kaptan played
  a round to a tie (Kaptan face up, the violet timer, both heads in Game History). No media key missed. The match
  was left to run out by its missed rounds.

- With the rosters' stakes held (2026-12-14), on the dev server at 1440 wide: at the village's AI table the chips were
  100, 200, 300 and 400 and More stopped at 400; at Kaptan's Court's, with 10,000 chips, the wager opened at 6,000,
  Less was off, and the chips ran 6,000 to 10,000. No bet was placed; the engine's tests hold every roster's ends,
  the queues and no limit. The challenge slider wasn't tried in the browser.

## Left to do

- The roster mockup's "x1.5" beside Karagatan is left out: it would be a rule. With it, each tier's own stakes.
- The mockup's multipliers (Karagatan "x1.5", Kadiliman "x2.0", Kabisayaan "x2.5", Kaptan's Court "x5.0") are left
  out: they would change what a win pays.
- Load the other tiers' backgrounds and onyxes after the table's first screen, not with it.

- Art: the designer's sources at twice the mockup's size would sharpen the portraits, the card backs and VS, and the
  background is a little soft on screens wider than its 2000 pixels; the avatars are still simple shapes.
- Rename the slug to `bato-bato-pick` if the name stays: table ids, wording keys and test ids still say
  `rock-paper-scissors`.
