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

## Left out

- **Real accounts, match history and leaderboards:** the framework has guests only, and keeps nothing across restarts.
- **Lobbies made on demand** (with a name and a shareable code): fixed tables stand in for them. Rooms made at run
  time would be a framework change.
- **The property tests** (`match.property.test.ts`): they need `fast-check`, which the repo doesn't have; adding it is
  a dependency change.

## What has run

- The rules' tests, the table's tests and the panel's tests (`npm run check`).
- Played in the browser on the dev server, between two guests: guest sign-up; a lobby challenge sent from the player
  card, declined (stake refunded) and accepted, and one played to the end (pot paid to the winner); two players paired
  by the quick-match queue (the match started; not played to the end). The AI tables were played on an earlier version
  of the port, not on this one.

## Left to do

- Art: the cards are emoji and the avatars simple shapes, as in the prototype.
