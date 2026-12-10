# rock-paper-scissors: notes

<!-- What changed from its prototype and why, what has run, and what is left. Travels with the game to VCW; its
rules, payouts and RTP are in GAME.md. -->

## Where it comes from

Ported from the Rock Paper Scissors prototype (`rock-paper-scissors-lorenzo-dev`): a pnpm monorepo with a Fastify and
WebSocket server, Postgres accounts and a double-entry ledger, matchmaking queues, lobbies and challenges, and a "vs AI"
mode.

- **Rules:** `packages/game-core` (`match.ts`, `rules.ts`, `rng.ts`) came over unchanged as `rules/match.ts` and
  `rules/cards.ts`, with their unit tests (`match.test.ts`, `cards.test.ts`). The match keeps its last reveal in its
  state (`lastRound`), since pages poll instead of receiving events.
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
- **Drawn in CSS and SVG** (`web/look.tsx`), from the skin's colour slots, so they stay sharp at any size: the smoked
  liquid glass of the boards, the balance, the fighters' cards and the dialogs (a backdrop blur, a sheen, a steel bevel,
  gold when lit), the obsidian title plaque with its cut corners, ember cracks and runes, the steel ribbons and the
  fighters' tab, the outcome badges, the bet bar, the bronze-ringed domes, the embossed chips, the molten Place Bet in
  its rune-carved frame, and the filigree corners and gold rules.
- **The fighters' cards** keep the portraits whole, with the panel's own hand badge laid over the mockup's (opaque, so
  its words are the panel's text); a card face up in the arena shows the portrait without that quarter. They are in
  the mockup's order: Aswang, Manananggal, Tikbalang.
- **The tab over the fighters** carries the round's line (the countdown, the outcome, what to do next), as the ribbon
  did before; the round and the pot sit under VS.
- **The lettering** is Cinzel, which the site already loads, for titles, names, buttons and badges, and the system's
  book serif (Palatino) for the rest.
- **Amounts** are chips, not the mockup's dollars: the repo plays for chips only.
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
  prototype's `archive/aswang-bawang-tikbalang`. Every table has the one look; there are no other skins.

## New at the table

- **Game History** lists the match's resolved rounds, which the engine keeps (`Game.rounds`).
- **Challenges at the quick-match table** (not in the prototype): any seated player can be challenged there,
  including one waiting in the queue, whose stake shows on hovering their seat; accepting leaves the queue. The
  seats sit below the bet bar, so the stakes come first.
- **The seat page:** a visitor first sees a page to take a seat (the table's seats, the guest sign-up, and the
  payouts beside them); the game opens once they're seated.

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

## Left to do

- Art: the designer's sources at twice the mockup's size would sharpen the portraits, the card backs and VS, and the
  background is a little soft on screens wider than its 2000 pixels; the avatars are still simple shapes.
- Rename the slug to `bato-bato-pick` if the name stays: table ids, wording keys and test ids still say
  `rock-paper-scissors`.
