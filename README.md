# Jeopardy! Practice Game

Host a practice game from [J! Archive](https://www.j-archive.com/) or write your own. Run multiple games on one server, each with a four-digit code, a private host screen, a shared audience board and phone buzzers.

| Join or host | Judge a response | Buzz in |
| --- | --- | --- |
| ![Home with code entry, board and host controls](screens/home.png) | ![Phone host showing the first player to buzz and the private answer](screens/host-phone.png) | ![A player's phone with an open buzzer](screens/player.png) |

## Quick start

Use **Node.js 22.12 or later**. CI and both Docker images use Node 22.

```bash
# Backend (from the project root)
npm ci
npm start

# Frontend (in a second terminal at the project root)
cd client/src
npm ci
npm run dev
```

Open [http://localhost:5173/](http://localhost:5173/) or the URL Vite prints. The React client proxies API and Socket.IO requests to the Express server (`VITE_SOCKET_URL`, default `http://localhost:3000`).

**Docker:** Run `docker compose up -d` or `docker build -t jeopardy .` followed by `docker run -p 3000:3000 jeopardy`. Open [http://localhost:3000/](http://localhost:3000/). See the [Docker guide](DOCKER.md) for configuration and storage.

**Tests:** Run `npm test` at the root after `npm ci`, with Git installed. The Node test runner starts temporary local servers for real Socket.IO gameplay and room checks. Media tests use a local archive fixture, version tests use a disposable Git repository, and wake lock tests mock the browser API. Neither the frontend nor a running game server is required.

## Host or join a room

Choose **Host a game**. Every new room gets its own four-digit code, including any leading zeros. To run two games side by side, open home in two tabs and host a game in each. Open each host's **Audience board**, or enter the code on home and choose **Show the board**.

**Cast the board, not the host screen.** Before loading clues, the board shows the code, QR link and live roster. Players scan the QR or enter the code on home, then choose a name. The screenshot shows an example address.

![Board lobby with a QR code and three connected players](screens/lobby.png)

- On HTTPS or localhost, the visible player and host rooms request a screen wake lock. The host keeps it while browsing, previewing, or editing games in the room. The audience board, standalone library, and multiplayer lab do not request it. The browser or device can still deny the request, for example in battery saver mode.
- **Invite** shows the QR and **Lock game**. Players can join mid-game until locked. A returning player on their original browser can reconnect even when locked. When unlocked, players can also claim disconnected seats by name. Use separate browser profiles or devices for different players in the same room.
- The code is not a host credential. The browser remembers a private host key per room. Reopen the same host URL in that browser, or use **Invite → Add another host device** to share a private link with a trusted co-host. Never project this link. Only hosts receive clue responses, and players and the board are sent a clue's text and media only while it is open, so nobody can read ahead or spot the Daily Doubles from their device. In Final Jeopardy, nobody but the host gets another player's wager or response until the reveal reaches it. The separate game library and editor are still public; use a trusted network.
- Set `PUBLIC_URL` on the server to the site's full HTTP(S) base URL for QR links. Otherwise links use the current site, replacing localhost with a detected private IPv4 address and keeping the frontend port. For phones, use the same Wi-Fi and allow access to that port. On a machine with several network adapters, set `PUBLIC_URL` explicitly if detection picks the wrong one. Never expose Vite to the public internet.

## Older smart TVs

Open **`/tv`** on the same server (for example `http://192.168.1.20:3000/tv`). Pick digits with the remote's arrows and OK, press number keys, or click the keypad. The fourth digit opens the audience board. Use Back to enter another code. Players scan the lobby QR code with their phones, not the TV.

The TV page targets Samsung 2018 and newer (Chromium 56+). Browsers without CSS size containers or container units automatically get it at home, `/#/board`, and `/#/board/0042` (example code). Join, host, library, editor and lab require a modern phone or computer. The TV page shows the same live game, including scores and control when enabled.

## Play without a TV

No screen to cast, or everyone on a video call? Choose **Phones only** under **How you play** when you host (or preview a game from the library), instead of **Play with a TV**. You can switch at any time in **Game menu → How you play**. Every phone then shows what the audience board would:

- **Picking a clue:** the real board, six categories across and five rows down, readable from 320px wide. Tap a category name to read it in full. **Show scores on phones** adds a standings strip; your own score is always in the header.
- **Reading and buzzing:** the clue in the board's type, with its image. Audio and video start with a tap on each phone. A small buzzer sits under the clue and stays there once the buzzers open.
- **After each clue:** every phone shows the correct response and who got it, for six seconds.
- **Daily Doubles, the end of a round and Final Jeopardy!:** each appears on every phone, including the reveal of each response and wager.

The host opens every clue by default. Turn on **Let the player in control pick** and that player taps the next clue on their phone; the host can still open any clue. As on the show, each round starts with a first picker in control: a random player in Jeopardy!, then the player with the lowest score in Double Jeopardy! (a tie goes to the player listed first). That holds in every room, so the "in control" bar names them before the first clue, and with player picks on they pick it from their phone. The audience board still works if someone opens it. These behaviors apply only to phones-only rooms; a TV room keeps the full-screen buzzer.

## Play a round

From the host screen, **Browse games** to select a season and game without losing your players. Loading from the home page library instead creates a new room. To try the buzzers without choosing a game, start a sample round.

![Audience board with played clues cleared, scores and who picks next](screens/board.png)

1. Select a clue, read it aloud, then choose **Open buzzers**. The first player to buzz answers out loud. Mark the response **Correct** or **Incorrect**. A miss reopens the buzzers only for players who haven't tried that clue.
2. For a Daily Double, select the player in control. They enter a wager on their phone before you reveal the clue.
3. End the round to show scores. In Final Jeopardy, players submit wagers and answers on their devices; each stays private, to the player and you, until your reveal reaches it. Reveal and judge the responses from the host screen.

On a large screen the host can read ahead, see the answers and manage scores beside the full board.

![Desktop host with six categories, individual clues and scores](screens/host-desktop.png)

**Custom games:** Open **Editor** from home to write clues and responses, mark Daily Doubles and save the game. **Import** and **Export** use JSON files. To edit a saved game, open **Browse games → Custom Games**.

**Clue media:** The server proxies `/media/` requests to J! Archive over HTTPS. Some games link to files that the archive no longer serves. Those files will still return 404.

## Give a player a boost

Tap a score on the host phone (or **Manage players** on a laptop), then **Boosts** beside a name. Everyone starts with the ordinary rules. Change any combination during play, in either room mode. Resetting with players or loading another game in this room keeps their boosts.

- **Head start:** open this buzzer 0.5, 1 or 2 seconds early. With 2 s, 0.5 s and no boost, the pads turn green at 0, 1.5 and 2 seconds. Only connected players who haven't tried this clue count. A miss starts a fresh race for those remaining.
- **Early-press lockout:** **Standard** follows the room setting (3 seconds by default). Choose **2 s**, **1 s**, **0.5 s** or **Off** for one player. With **Off**, early taps do nothing. Tap again when your own pad says **Buzz!** A lockout delays only your pad: if you have a 2-second head start and 0.5 seconds of lockout left, the others still wait 2 seconds.
- **Wrong answers:** lose half the clue value, lose nothing or stop at $0 (no further loss if already negative). Correct answers and Daily Double and Final wagers still count in full.
- **First-letter hint:** only that player's phone shows the initial and blanks, like `L _ _ _ _ _ _` for Lincoln. This includes their Daily Double and Final clues, never the wagering screen.

A lightning bolt marks boosted players. Tap **Boosts** on a boosted phone or **Room boosts** on any other phone to see the rules in effect, even with scores hidden.

## Room lifetime

Rooms live in a single server process. **A server restart ends all rooms**; custom game files remain on disk. When the last host leaves, the other screens show a countdown. A host returning within 30 minutes cancels it. The following server environment variables accept positive integers:

| Setting | Default | Meaning |
| --- | ---: | --- |
| `ROOM_LIMIT` | 100 | Concurrent rooms, not players |
| `ROOM_HOST_GRACE_MS` | 1800000 | 30 minutes without a host |
| `ROOM_FINISHED_IDLE_MS` | 600000 | 10 minutes with no screens connected after game over |
| `ROOM_MAX_AGE_MS` | 43200000 | 12 hours from room creation, even if occupied |
| `ROOM_CODE_COOLDOWN_MS` | 3600000 | One hour before a closed code can be reused |
| `ROOM_SWEEP_MS` | 60000 | Expiration check interval |

## Rehearse a multiplayer game

Open [Multiplayer lab](http://localhost:5173/#/lab) on the Vite dev server (use the port Vite prints). It opens a separate game room with a host, an audience board and three independently connected player screens. Unlike ordinary player tabs, they don't share a player ID. Refreshing the lab restores the seats in that tab; restarting the backend clears the game.

**Enablement:** `npm run dev` includes the lab automatically. A normal production build excludes the lab routes, link and JavaScript chunk. For a private test or staging deployment, set `VITE_ENABLE_LAB=true` **when building the frontend** (for example, `VITE_ENABLE_LAB=true npm run build` in a POSIX shell, or `$env:VITE_ENABLE_LAB='true'; npm run build; Remove-Item Env:VITE_ENABLE_LAB` in PowerShell). Deploy that build only to the test environment. Changing the running server's environment does not change a built client. The lab uses ordinary host and player sockets; there is no server switch. Anyone with access to the test build can open the lab.

**Host and one phone:** Remove the default seats with their **X** buttons. Leave the name blank and choose **Add empty seat** to practice signing in or rejoining from the player screen without simulated delay. At widths of 1408px or more, **Wide host** puts the desktop board beside the player screens. On smaller displays, the arrow beside **Host** opens that room's host in another tab.

1. In **Host**, start a sample round or load a game. Loading keeps the players and resets their scores to $0. Add named players with **Add player** or remove a seat with its **X**. Use the player screens to buzz, wager and answer, just as on separate phones.
2. For a six-player race, choose **Add 3 bots**, then **All bots**. Pick a regular clue and select **Open buzzers**. The host judges the winner; a miss lets the other bots try. Use **All manual** or each seat's **Bot** switch to take over.
3. Open a seat's settings to change boosts, reaction time, upload delay, wager percentage and Final accuracy. Boosts apply immediately. Bot reaction starts when that seat's pad opens. The two times on a bot are reaction + delay. Delay applies to manual buzzes too, after the real clock-synced timestamp is recorded. It simulates outgoing buzz latency only. The server compares timestamps within its 50 ms window.
4. For a Daily Double, select the player and choose **Continue**. A bot submits its own wager, using the configured percentage of the maximum (at least $5). Show the clue and judge the answer as host. In Final, bots wager the same percentage of their available score and submit responses automatically.

**Phones-only rehearsal:** The **Room** card has **Phones only** and **Player in control picks** switches, the same settings as the host's Game menu, and **Phone width** (Fit, 390, 320) to set how wide each seat is, so you can check a small phone without one. Every seat then shows what a real phone shows: the board, the clue with its small buzzer and the correct response. The audience board is optional in this mode. Each round starts with the show's first picker in control (a random player in Jeopardy!, the lowest score in Double Jeopardy!). With **Player in control picks** on, a bot that has control picks its own clue, the first of a round included and otherwise once the response card is gone, and you can pick from a human seat. The host can open any clue meanwhile.

**Phones:** Select **Join by phone** and scan the QR code on the same trusted Wi-Fi, or enter the lab host's four-digit code on home.

## Development and releases

The app uses React 19, TypeScript and Vite with an Express and Socket.IO backend. See the [project structure](docs/PROJECT_STRUCTURE.md) and [Socket.IO API](docs/README_SOCKETS.md).

**Git tags set the version.** A commit tagged `v2.1.0` builds as `2.1.0`. Three commits later the build might be `2.1.1-dev.3+abc1234`. Check the home footer for the short version, **Game menu → About** for the full version, or `/api/version` for build details.

To release, tag the intended commit and push that tag, for example `git tag v2.1.0 && git push origin v2.1.0`. That push triggers the release workflow. No package edits or release button are needed. See the [versioning guide](docs/VERSIONING.md) for local builds, CI and release instructions.

## Credits

This project began as a fork of [theGrue/jeopardy](https://github.com/theGrue/jeopardy), theGrue's original AngularJS player for J! Archive games. The app has since been rebuilt. [J! Archive](https://www.j-archive.com/) supplies the game data.

## Disclaimer

> The Jeopardy! game show and all elements thereof, including but not limited to copyright and trademark thereto, are the property of Jeopardy Productions, Inc. and are protected under law. This website is not affiliated with, sponsored by, or operated by Jeopardy Productions, Inc.
