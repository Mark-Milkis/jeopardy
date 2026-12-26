# Jeopardy! Practice Game

This app was hacked together over a couple of weekends to help practice for Jeopardy! It reads games from [J! Archive](http://www.j-archive.com/) and displays them via separate interfaces to the host and the contestants.

## 🚀 Version 2.0 - React + Socket.IO

The app has been modernized with a new React frontend and real-time Socket.IO backend:

- **Modern Stack**: React 19 + TypeScript + Vite
- **Real-time Sync**: Socket.IO for instant game state updates across all views
- **Multiple Views**: Host, Player and Board, plus an optional multiplayer test lab
- **Better UX**: Improved buzzer logic, Daily Double handling, and Final Jeopardy flow
- **Automated Versioning**: Semantic versioning for releases, git SHA for dev builds

**Quick Start (v2):**
```bash
# Backend (from project root)
npm ci
npm start

# Frontend (in new terminal)
cd client/src
npm install
npm run dev
```

### Host or join a room

Open the [home screen](http://localhost:5173/) and choose **Host a game**. Every new room gets its own four-digit code, including any leading zeros. To run two games side by side, open home in two tabs, host a game in each, and open each host's **Audience board**. Before loading clues, the board shows the code, QR link and live roster. Players can scan it or enter the code on home, then choose a name. **Show the board** accepts the same code.

- **Invite** in the host header shows the QR and **Lock game**. Players can join mid-game until locked. A returning player on their original browser can reconnect even when locked. When unlocked, players can also claim disconnected seats by name. Use separate browser profiles or devices for different players in the same room.
- The code is not a host credential. The browser remembers a private host key per room. Reopen the same host URL in that browser, or use **Invite → Add another host device** to share a private link with a trusted co-host. Never project this link. Only hosts receive clue answers over Socket.IO. The separate game library and editor are still public; use a trusted network.
- **Browse games** from the host to load into that room and keep players. Loading from the home page library instead creates a new room. A server restart ends all rooms; custom game files remain on disk.
- Set `PUBLIC_URL` on the server to the site's full HTTP(S) base URL for QR links. Otherwise links use the current site, replacing localhost with a detected private IPv4 address and keeping the frontend port. For phones, use the same Wi-Fi and allow access to that port. On a machine with several network adapters, set `PUBLIC_URL` explicitly if detection picks the wrong one. Never expose Vite to the public internet.

Rooms live in a single server process. The server checks once per minute and warns remaining screens when the last host leaves. A host returning within 30 minutes cancels that countdown. The following server environment variables accept positive integers:

| Setting | Default | Meaning |
| --- | ---: | --- |
| `ROOM_LIMIT` | 100 | Concurrent rooms, not players |
| `ROOM_HOST_GRACE_MS` | 1800000 | 30 minutes without a host |
| `ROOM_FINISHED_IDLE_MS` | 600000 | 10 minutes with no screens connected after game over |
| `ROOM_MAX_AGE_MS` | 43200000 | 12 hours from room creation, even if occupied |
| `ROOM_CODE_COOLDOWN_MS` | 3600000 | One hour before a closed code can be reused |
| `ROOM_SWEEP_MS` | 60000 | Expiration check interval |

After installing both sets of dependencies, run `node --test server/sockets/gameSocket.test.js` for the real Socket.IO room tests.

### Rehearse a multiplayer game

Open [Multiplayer lab](http://localhost:5173/#/lab) on the Vite dev server (use the port Vite prints). It opens a separate game room with a host, an audience board and three independently connected player screens. Unlike ordinary player tabs, they don't share a player ID. Refreshing the lab restores the seats in that tab; restarting the backend clears the game.

**Enablement:** `npm run dev` includes the lab automatically. A normal production build excludes the lab routes, link and JavaScript chunk. For a private test or staging deployment, set `VITE_ENABLE_LAB=true` **when building the frontend** (for example, `VITE_ENABLE_LAB=true npm run build` in a POSIX shell, or `$env:VITE_ENABLE_LAB='true'; npm run build; Remove-Item Env:VITE_ENABLE_LAB` in PowerShell). Deploy that build only to the test environment. Changing the running server's environment does not change a built client. The lab uses ordinary host and player sockets; there is no server switch. Anyone with access to the test build can open the lab.

**Host and one phone:** Remove the default seats with their **X** buttons. Leave the name blank and choose **Add empty seat** to practice signing in or rejoining from the player screen without simulated delay. At widths of 1408px or more, **Wide host** puts the desktop board beside the player screens. On smaller displays, the arrow beside **Host** opens that room's host in another tab.

1. In **Host**, start a sample round or load a game. Loading keeps the players and resets their scores to $0. Add named players with **Add player** or remove a seat with its **X**. Use the player screens to buzz, wager and answer, just as on separate phones.
2. For a six-player race, choose **Add 3 bots**, then **All bots**. Pick a regular clue and select **Open buzzers**. The host judges the winner; a miss lets the other bots try. Use **All manual** or each seat's **Bot** switch to take over.
3. Open a seat's settings to change reaction time, upload delay, wager percentage and Final accuracy. The two times on a bot are reaction + delay. Delay applies to manual buzzes too, after the real clock-synced timestamp is recorded. It simulates outgoing buzz latency only. The server compares timestamps within its 50 ms window.
4. For a Daily Double, select the player and choose **Continue**. A bot submits its own wager, using the configured percentage of the maximum (at least $5). Show the clue and judge the answer as host. In Final, bots wager the same percentage of their available score and submit responses automatically.

**Phones:** Select **Join by phone** and scan the QR code on the same trusted Wi-Fi, or enter the lab host's four-digit code on home. Vite proxies the API and Socket.IO to the backend (`VITE_SOCKET_URL`, default `http://localhost:3000`).

**Docker Quick Start:**
```bash
# Using Docker Compose (easiest)
docker compose up -d

# Or build and run manually
docker build -t jeopardy .
docker run -p 3000:3000 jeopardy
```

📖 **Documentation**:
- [Socket.IO API](README_SOCKETS.md)
- [Project Structure](PROJECT_STRUCTURE.md)
- [Versioning System](VERSIONING.md) - Automated semantic versioning with GitHub Actions
- [Version Quick Reference](VERSION_QUICK_REF.md)
- [Docker Guide](DOCKER.md) - Complete Docker documentation

---

## 🔖 Versioning & Releases

This project uses automated semantic versioning:
- **Release versions**: Clean semantic versions (e.g., `v2.0.0`)
- **Development builds**: Include git SHA (e.g., `2.0.0+abc1234.feature-branch`)
- **GitHub Actions**: Automated builds and releases

**Create a release:**
```bash
# Via GitHub Actions UI (recommended)
# Actions → Version Bump → Select patch/minor/major

# Or manually tag
git tag -a v2.1.0 -m "Release v2.1.0"
git push origin v2.1.0
```

**Check version:**
```bash
curl http://localhost:3000/api/version
```

See [VERSIONING.md](VERSIONING.md) for complete documentation.

---

## 📦 Legacy AngularJS Code (Archived)

The original AngularJS frontend has been archived to `/legacy-angular/` to avoid confusion. It's preserved for reference but is no longer maintained. See [legacy-angular/README.md](legacy-angular/README.md) for details.

---

## Original Setup

Our typical setup for the practice games was:

* Computer running this app, placed on host podium
* Physical buzzer system (lots of schematics are available out there!)
* A large screen to display the game board and clues to the contestants
  * A Chromecast and the Google Cast extension for Chrome make this super easy!

The objective was to run games as close to the real thing as possible, so other simulators out there that provided keyboard buzzing, typing in answers, or hiding the answer from the host were not suitable. Nor were apps that left out key features like Daily Doubles and Final Jeopardy.

## Screenshots

### Game Board

![board1](/screens/board1.png?raw=true "Game Board")

![board2](/screens/board2.png?raw=true "Game Board")

### Host Interface

![host1](/screens/host1.png?raw=true "Host Interface")

![host2](/screens/host2.png?raw=true "Host Interface")

![host3](/screens/host3.png?raw=true "Host Interface")

### Custom Game Editor

You can create and edit your own custom Jeopardy games using the built-in editor.

## Getting Started

This app runs on [Node.js](https://nodejs.org/), make sure to install it before continuing. Also, if you don't have a buzzer, build one!

### Running the App

1. Clone this repository to your computer.
2. Open a command prompt in the root folder of the repository.
3. Install dependencies from NPM and Bower, by running `npm install && bower install`
4. Start the game server with `npm start`
5. Open http://localhost:3000/ for the host interface.
6. Open http://localhost:3000/#/board for the clue board.
   * If you have a Chromecast, this is the tab you'll want to cast!

### Starting a Game

Once the server is started, the board will play the Jeopardy! theme to get your contestants pumped up. The host can then select from any game on J! Archive, starting by season, then drilling down to individual games. When the host chooses a game, a summary screen will appear, showing the categories for the game and how many clues are available for each category. I recommend finding a game with all the clues available for the best experience.

Once the game has been chosen, the host enters the contestant names at the top of the screen and clicks the "Start Game" button. The music ends on the board and the Jeopardy! round will be displayed.

### Playing the Game

This is pretty easy for the contestants, the person in control of the board picks a clue, the host reads it, they buzz in to answer, repeat until no clues remain.

If you've decided to step in to the shoes of Alex Trebek, you'll have to learn a bit. There's a pin next to the name of the player in control of the board. Call on them to pick a clue. Click on the clue, and it will pop up on your screen as well as the board. Read it to the contestants and them buzz in. Your screen will also have the answer, so be sure not to read that! If someone buzzes in and gets it wrong, click the X underneath their name. If they get it right, hit the checkmark. Hit the Submit button to end the clue and update scores. The control pin will automatically switch to whichever player answered correctly. If no one gets it right, control of the board does not change.

If you see a yellow "DD" next to a clue, it's a Daily Double! Don't start reading it right away! The contestant who got it needs to bid first. Make sure the correct name is highlighted, enter the contestant's bid, then hit the Confirm button. Now read the clue and record whether they get it correct.

If you see a red "TS" next to a clue, that means it was a Triple Stumper on the show. Nothing too significant, but sometimes it's nice to tell your contestants they're smarter than the folks on the show that day!

When all the clues are gone, hit the "End Round" button. Between the Jeopardy! and Double Jeopardy! rounds, the contestants' scores will be displayed on the board, and control will be given to the player with the lowest score.

When you reach Final Jeopardy!, you must enter the contestants' wagers before the question is displayed. If you really want to get serious, there will be a link to J! Archive's wagering suggestions page, automatically populated with your contestants' names and scores. If you're actually practicing for Jeopardy!, you'd better be learning how to wager properly. Confirm the wagers, read the question (the Think! music will automatically start playing), let your contestants write down their answers, then enter the results. Hit the "End Round" button one last time to display your contestants' final scores on the big screen, and you're all done! (This is dumb that I didn't just make it happen automatically, but oh well.)

### Creating Custom Games

You can create and edit your own custom games using the built-in editor:

1. From the main screen, click on "Custom Games" in the seasons list.
2. Click the "Create New Custom Game" button at the top of the page.
3. In the editor, you can:
   * Set the game title and add comments
   * Navigate between Jeopardy!, Double Jeopardy!, and Final Jeopardy! rounds
   * Edit category names and create clues with their answers
   * Mark clues as Daily Doubles or Triple Stumpers
4. Click "Save Game" to store your custom game for later use.
5. Use "Download Game" to export your custom game as a JSON file for backup or sharing.
6. Use "Import Game" to load a previously downloaded game file.

### Editing Existing Custom Games

You can edit your existing custom games:

1. From the "Custom Games" section, find the game you want to edit.
2. Click the pencil icon next to the game to open it in the editor.
3. Make your changes to the game content.
4. Click "Save Game" to update the existing game, or "Save as New" to create a duplicate.
5. The editor will show "Editing Existing Game" in the title when working on a saved game.

Let's just reiterate that, be sure to hit "End Round" at the end of Final Jeopardy! This will display the final scores, as well as save a log of the game's results to a file on your computer in the `games` folder. You are also given some convenient links to the J! Archive so you can see how the real game played out. You can then use the "Reset Game" button if you'd like to play again, or use your browser's Back button to go back and pick another game.

## Known Issues

* Media is proxied from J! Archive, so if a clue had pictures, they will be shown on the game board. However, media frequently comes up missing on J! Archive. The links are there, but they don't go to anything. In other cases, the media linked is not an image but an MP3 audio clip or WMV video clip. The board is dumb and tries to display everything as an image, so these also do not appear correctly.

* Some bits of the interface are clunky and could be streamlined, such as picking the player for a Daily Double or having to manually end the round when all clues are answered.

* Contestants are only shown their scores between rounds, at Daily Doubles, and before Final Jeopardy! I just couldn't find any good board real estate to use on it, and on the real set, they're not very convenient to look at during the game anyhow.

* The order in which clues were chosen is not persisted to the saved game file.

* There is no easy way to adjust a contestant's score if the host makes a mistake. When necessary, we just added some scoring notes in the field with the contestant's name.

* There is no way to un-answer a clue or un-end a round. Once they're gone, they're gone, unless the entire game is reset.

## Technology

This project is based on the excellent [angular-socket-io-seed](https://github.com/btford/angular-socket-io-seed) template, so it can use Socket.io to push messages from the host interface, through the server, to the game board. There's no way I could have gotten it up and running quickly without this, this was my first project with sockets!

Other key tech includes:

* [UI Bootstrap](https://angular-ui.github.io/bootstrap/) for modal dialogs and carousels.
* [cheerio](https://github.com/cheeriojs/cheerio) for parsing J! Archive HTML pages.
* [http-proxy](https://github.com/nodejitsu/node-http-proxy) for serving images from J! Archive.

## Disclaimer

Borrowing this one from J! Archive, just in case.

> The Jeopardy! game show and all elements thereof, including but not limited to copyright and trademark thereto, are the property of Jeopardy Productions, Inc. and are protected under law. This website is not affiliated with, sponsored by, or operated by Jeopardy Productions, Inc.
