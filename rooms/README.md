# Rooms: the server behind multiplayer

A small Cloudflare Worker that passes messages between the players in a private room of Yorkville Driver. The game's side is `js/enh/rooms.js` (line, settings, pop-up) and `js/enh/friends.js` (drawing).

- One Durable Object per room code (`src/worker.js`); what a room does is in `src/core.js`, tested by `tools/tests/rooms.test.js`.
- Up to 5 players and 20 listeners a room (`MAX_PLAYERS`, `MAX_WATCHERS`). A listener has multiplayer off and only hears nicknames: who is on, who joins. Never a place, and players are not told about listeners.
- **Saves nothing**: no database, no log of names or places. Messages are rebuilt field by field before they are passed on.
- Only pages of `ALLOWED_ORIGINS` may connect (a browser rule; a script can fake it). Joining is limited to 20 a minute per address, a player to 16 messages a second. No accounts, passwords, keys or secrets.
- It is a server of its own. It has nothing to do with the arcade's referee, and must not be merged with it. It shares the account's free daily allowance, though.

## Try it on this computer

    cd rooms
    npx wrangler dev --port 8787 --var "ALLOWED_ORIGINS:http://localhost:8013"

Then open the game at http://localhost:8013 (the port given above): on localhost the game always uses `ws://localhost:8787`. No Cloudflare account is needed.

## Put it online (once, by the owner)

In the Cloudflare dashboard, in the account that has `arcade-referee`:
1. **Workers & Pages → Create → Import a repository**, pick `explorer3D`.
2. Name `explorer3d-rooms`, root directory `rooms`, deploy command `npx wrangler deploy`. Deploy.
3. Put the address it shows into `LIVE` in `js/enh/rooms.js`, as `wss://…workers.dev`. While `LIVE` is empty the Friends tab is hidden and the game never contacts a server.

After that every push to `main` that changes this folder updates the server (set the build watch path to `rooms/*` so other pushes don't rebuild it).

## Free plan

100,000 requests a day, 20 incoming messages counting as one, and 13,000 GB-s of running time (about 28 hours of one busy room). Over it, multiplayer stops until midnight UTC; the game itself carries on. Players send 10 messages a second only with a friend within 500 m, less further off, one every 4 s standing still, none when alone.
