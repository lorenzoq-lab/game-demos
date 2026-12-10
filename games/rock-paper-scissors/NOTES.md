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

## The Elements Duel look

The game is shown as Elements Duel, after a design mockup (kept in DVC as `assets/src/source/mockup.webp`): rock,
paper and scissors are drawn as fire, water and grass; the rules and the code's names are unchanged.

- **The art:** only what can be lifted whole was cut from the mockup: the logo, VS, the coin, the element icons, plus
  and minus, the cycle card, and three corners of the scene (blossom branch with lantern, the bridge lanterns), faded
  at their inner edges. That's 15 files in `assets/src/art/`, listed in `assets/files.ts`, cut by
  `assets/src/source/slice.cjs.txt` (a Node script using the repo's `sharp`; run it with `SHARP` set to
  `node_modules/sharp`). Nothing in them is painted in.
- **Drawn in CSS** (`web/look.tsx`), from the skin's colour slots: the sky, the boards, ribbons, cards, hand buttons,
  outcome pills, the bet bar, the chips and Place Bet. They stay sharp at any size and on high-density screens.
  A first version cut every frame and button from the mockup as well and painted in the text and what lay under the
  interface; those fills looked blurry, so it was dropped.
- **The pictures** are the mockup's own pixels (it is 2000 wide), so the large icons and the logo are a little soft
  when drawn bigger than that on a high-density screen; sources from the designer at twice the size would fix it.
- **Amounts** are chips, not the mockup's dollars: the repo plays for chips only.
- **The lettering** uses the system's rounded face (SF Pro Rounded on Apple devices); the mockup's own font would be
  a font file, a new media type for the framework.
- **Game History** lists the match's resolved rounds, which the engine now keeps (`Game.rounds`).
- **Challenges at the quick-match table** (new, not in the prototype): any seated player can be challenged there,
  including one waiting in the queue, whose stake shows on hovering their seat; accepting leaves the queue. The
  seats sit below the bet bar, so the stakes come first.
- **The seat page:** a visitor first sees a page to take a seat (the table's seats, the guest sign-up, and the
  payouts beside them); the game opens once they're seated.
- **The night skin** is gone: every table has the Elements Duel look.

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
- With the Elements Duel look, at 1440 wide and on a phone (375 wide): sign-up at an AI table, a bet placed with the
  chips, rounds won, lost and tied with Game History filling in, a match played to the end (lost, by forfeit, then
  again by hearts), and a lobby with its seats. Then, with the frames drawn in CSS and the seat page: the seat page
  at a lobby, the AI table and the quick-match table, sign-up from it, rounds against the AI, and the quick-match
  table's bet bar on a phone. Quick match and lobby challenges were not played again with the new look.

## Left to do

- Art: the designer's sources at twice the mockup's size would sharpen the logo and icons, and a full scene without
  the interface could replace the drawn sky; the avatars are still simple shapes.
- Rename the slug to `elements-duel` if the name stays: table ids, wording keys and test ids still say
  `rock-paper-scissors`.
