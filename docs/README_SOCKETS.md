# Socket.IO Integration Guide

## Architecture Overview

The Jeopardy Pro v2 application uses Socket.IO for real-time bidirectional communication between:
- **Host View**: Controls game flow, opens clues, judges answers
- **Player Views**: Individual player screens with buzzer controls
- **Board View**: Large display showing game board and active clues

Both `/#/board/CODE` and the older-browser `/tv/#/board/CODE` use `GameProvider` to send `game:join` with `{ gameId: CODE, role: 'board' }` on every connection. The four digits are a string. Neither creates a player nor sends host credentials. Both receive the same public `gameState:update`, display `hostAwayUntil` and stop on `game:closed`. The TV lobby links phones to the main `/#/play/CODE` route, not the TV page.

## Backend Structure

### Socket Server: `/server/sockets/gameSocket.js`

The server maintains game state in memory and broadcasts updates to all connected clients.

**Key Features:**
- Room-based game isolation (multiple games can run simultaneously)
- Player management with unique IDs
- Buzzer timing and lockout logic
- Daily Double and Final Jeopardy workflows
- Automatic penalty handling for early buzzes

### Socket Events

#### Client → Server (Emit)

- `game:create` - Create a room: `emit('game:create', { settings }?, ack)`. `settings` is optional and may hold `phonesOnly` and `playerPicks` (booleans); a bare `emit('game:create', ack)` still makes a TV room.

**Player Actions:**
- `game:join` - Join a game room (with optional playerName)
- `player:buzz` - Player attempts to buzz in
- `player:pickClue` - `{ gameId, clueId }`, optional ack. Open the next clue from a phone. Accepted only in a phones-only room with `playerPicks` on, while the board shows, from the connected device of the player in control (`controlPlayerId`), for a clue still on the board. It does exactly what `host:openClue` does. Anything else replies `{ ok: false, reason }` and emits `game:denied` to the sender.
- `player:submitWager` - Submit a Final Jeopardy wager
- `player:submitDailyDoubleWager` - `{ gameId, playerId, amount }`, optional ack. Send on the selected player's active socket in this room, not the host's or a previous connection. Accepted only in `DAILY_DOUBLE` before the clue is shown; `amount` is a whole number from $5 to the larger of the player's score and $1,000 ($2,000 in Double Jeopardy!). Stored as `dailyDoubleSubmittedWager` until the host shows the clue. Rejections reply `{ ok: false, reason, min, max }` and emit `player:dailyDoubleWagerRejected`.
- `player:submitFinalAnswer` - Submit Final Jeopardy answer

**Host Actions:**
- `host:openClue` - Open a clue (automatically detects Daily Doubles)
- `host:closeClue` - Close current clue and return to board
- `host:armBuzzers` - Enable buzzers for players
- `host:handleJudgment` - Judge answer as correct/incorrect
- `host:cancelBuzz` - Reset buzzers without penalty
- `host:updateScore` - Manual score adjustment
- `host:updateBoosts` - `{ gameId, playerId, boosts }`, host only. Patch any subset of `headStartMs` (0, 500, 1000, 2000), `lockoutMs` (`null` for Standard, 2000, 1000, 500, 0 for Off), `wrongAnswer` (`full`, `half`, `free`, `floor`) and `hint` (boolean). Defaults (0, `null`, `full`, false respectively) clear those fields. Optional ack `{ ok: true }` or `{ ok: false, reason }` plus `game:denied` on refusal. Invalid patches do not partially apply. Seats retain their boosts on reconnect, load and reset with `keepPlayers`.
- `host:skipClue` - Skip clue without awarding points
- `host:setDailyDoubleConfig` - Set Daily Double player and wager
- `host:resolveDailyDouble` - Resolve Daily Double outcome
- `host:startRound` - Start a round. With `categories` it is a sample or custom round (and drops any loaded game); without them the server uses the loaded game's categories for that round. It puts the round's first picker in control (`controlPlayerId`), as on the show: a random player in Jeopardy!, the lowest score in Double Jeopardy! (a tie goes to the player listed first), nobody in Final Jeopardy! or when there are no players
- `host:loadGame` - Load a library game `{ gameId, game: { id, title }, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } }` (each a `Category[]`), with an optional ack `({ ok, players, round } | { ok: false, reason })`. A new game in the same room: players stay with scores reset to $0, board settings stay. The server keeps every round, sets `loadedGame` `{ id, title, rounds }` (category counts) in the state and starts the first round that has categories, with its first picker in control as for `host:startRound`, so a host refresh keeps Double Jeopardy! and Final Jeopardy!
- `host:endRound` - End the current round and show the round-end screen
- `host:continueFromRoundEnd` - Back to board: from the round-end screen only, reopen the current round's board (played clues stay played)
- `host:setFinalRevealPhase` - Enter Final Jeopardy reveal mode
- `host:revealPlayerFinal` - Feature a player during Final reveal
- `host:updateSettings` - Update game configuration. Switches: `locked`, `showScoresOnBoard`, `showControl`, `phonesOnly`, `playerPicks`. Turning `phonesOnly` off also clears any response reveal still on screen
- `host:resetGame` - Reset entire game state (`keepPlayers` keeps everyone with $0); also drops a loaded game

#### Server → Client (Listen)

- `gameState:update` - Complete game state broadcast. The host receives everything. Everyone else receives the trimmed state described under *What players are sent*
- `player:joined` - Confirmation of player joining with assigned ID
- `player:earlyBuzz` - Notification of early buzz penalty
- `player:lockedOut` - Notification of lockout status
- `player:dailyDoubleWagerRejected` - `{ reason, min, max }` when a Daily Double wager is refused
- `game:denied` - `{ reason }` when the server refuses an action from that device, such as a pick from the wrong player

### Game State Structure

```typescript
{
  gameId: string
  phase: 'BOARD' | 'CLUE' | 'DAILY_DOUBLE' | 'FINAL_JEOPARDY' | 'FINAL_REVEAL' | 'GAME_OVER'
  round: 'JEOPARDY' | 'DOUBLE_JEOPARDY' | 'FINAL_JEOPARDY'
  categories: Category[]
  activeClueId: string | null
  buzzersOpen: boolean         // a race is underway; check the player's own buzzerStatus
  incorrectCost?: number       // host only, during ordinary judging
  responseHint?: string        // eligible phone only, while the clue is shown
  activePlayerId: string | null
  controlPlayerId: string | null  // who picks the next clue: the round's first picker, then the last correct answerer
  players: Player[]
  lastBuzzTime: number
  earlyBuzzPenaltyDuration: number
  dailyDoublePlayerId: string | null
  dailyDoubleWager: number | null
  phonesOnly: boolean          // no shared board: phones show the board, the clue and the results
  playerPicks: boolean         // phones-only rooms: the player in control taps the next clue
  lastReveal: Reveal | null    // phones-only rooms: the response just given, for a few seconds
}

// Set when a clue closes in a phones-only room, cleared by the server after REVEAL_MS (6 s) or at the next clue.
// `playerId` is who answered: the player judged correct, or the Daily Double player either way. null when nobody got it.
type Reveal = {
  clueId: string
  answer: string
  until: number
  playerId: string | null
  correct: boolean | null
  amount: number
  dailyDouble?: true
}
```

### What players are sent

The host's sockets get the whole state. Every other socket in the room (players and the audience board) gets `publicState`, in `server/sockets/rooms.js`:

- A clue is reduced to `{ id, categoryId, value, isCompleted }`. Its `question` and `media` are added only while it is the open clue, and a Daily Double's only after the host has shown it, once the wager is set.
- `isDailyDouble` is sent only for the open clue, so the board does not reveal where the Daily Doubles are.
- `answer` and `tripleStumper` are never sent. The Final Jeopardy! response is not sent either: phones show what each player wrote, not the correct response.
- A player's Final Jeopardy! `wager` and `finalAnswer` are sent only to that player and the host until the host's reveal shows them: the Final reveal step (`host:setFinalRevealPhase`) with that player featured (`host:revealPlayerFinal`), or once the player has been judged. Everyone else, boards and other phones, gets `finalWagerLocked` and `finalAnswerLocked` (`true` once entered, omitted before) instead, so a "submitted" indicator works without the value. When the game ends the entries are withheld again. A player who reloads is sent their own entries again.
- Players' socket IDs are removed.
- `player.boosts` is visible for badges and explanations, absent when all options are standard. `responseHint` is not part of the game or the shared payload. The server removes parentheticals (including archive alternatives), leading articles and question wording. It keeps words like “or” in titles and counts letters on both sides of a slash or apostrophe without revealing punctuation. Only the eligible device's copy gets the masked hint. This includes the selected Daily Double player after the wager is confirmed and boosted Final players during the clue, not the reveal.

This applies to every room, TV or phones-only. A player's phone sees a clue only while it is being read, and nobody sees another player's Final wager or response before it is revealed.

## Frontend Integration

### Service: `/client/src/services/gameService.tsx`

The GameProvider wraps the entire React app and provides:
- Automatic Socket.IO connection on mount
- Real-time game state synchronization
- Action methods that emit socket events
- Connection status tracking

**Context Values:**
- `gameState` - Current game state
- `isConnected` - Socket connection status
- `currentPlayerId` - Local player's ID (if joined as player)
- Action methods (joinGame, buzz, openClue, etc.)

### Usage in Components

```tsx
import { useGame } from '../services/gameService';

function PlayerView() {
  const { gameState, buzz, currentPlayerId, isConnected } = useGame();
  
  const handleBuzz = () => {
    if (currentPlayerId) {
      buzz(currentPlayerId);
    }
  };
  
  return (
    <div>
      {!isConnected && <p>Connecting...</p>}
      <button onClick={handleBuzz}>BUZZ</button>
      <p>Score: {gameState.players.find(p => p.id === currentPlayerId)?.score}</p>
    </div>
  );
}
```

## Setup Instructions

### Backend Setup

1. Install dependencies:
```bash
cd /workspaces/jeopardy
yarn install
```

2. Start the server:
```bash
node app.js
```

Server will run on `http://localhost:3000`

### Frontend Setup

1. Navigate to client directory:
```bash
cd /workspaces/jeopardy/client/src
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```bash
cp .env.example .env
```

4. Start Vite dev server:
```bash
npm run dev
```

Frontend will run on `http://localhost:5173` (or next available port)

### Testing the Connection

1. Start backend server
2. Start frontend dev server
3. Open browser to frontend URL
4. Open browser console - you should see: `Connected to Socket.IO server`
5. Navigate to Host view or Player view to test functionality

## Deployment Considerations

### Production Socket URL

Update `.env` in client to point to production server:
```
VITE_SOCKET_URL=https://your-production-server.com
```

### CORS Configuration

The Socket.IO server may need CORS configuration for production. In `app.js`:

```javascript
const io = require('socket.io').listen(server, {
  cors: {
    origin: "https://your-frontend-domain.com",
    methods: ["GET", "POST"]
  }
});
```

### State Persistence

Current implementation uses in-memory state. For production:
- Consider Redis for distributed state management
- Implement session reconnection logic
- Add game state persistence to database

## Game Flow Examples

### Standard Clue Flow

1. Host clicks clue → `host:openClue`
2. Server updates phase to CLUE, locks buzzers
3. Host reads clue, then clicks "Open buzzers" → `host:armBuzzers`. Find the largest head start among connected players who have not missed, including anyone serving a lockout. Each seat opens at the later of its own `lockedOutUntil` and `armTimestamp` plus the difference between that largest head start and its own. Recompute on changes without taking back a live pad. `buzzerOpensAt` is server time. `LOCKED` becomes `ARMED` at release.
4. Player clicks buzz button → `player:buzz`. A press before that seat opens triggers `player:earlyBuzz` with `penaltyDuration` in ms from `player.boosts.lockoutMs` or the room's `earlyBuzzPenaltyDuration` (normally 3000) when unset. With 0, ignore early presses without a penalty event, lockout or queued buzz. The player must press again after opening. Server receipt must be on time. Synced taps within 500 ms of receipt get 50 ms drift tolerance, never an arbitration time before opening.
5. After the usual 50 ms arbitration window, the server sets `activePlayerId` and `WINNER` without waiting for later pads.
6. Host judges answer → `host:handleJudgment(true/false)`
7. If correct: return to BOARD, mark clue complete
8. If incorrect: deduct full value, half value, nothing, or at most the positive balance (`floor`). Daily Double and Final wagers are unaffected. Restart head starts for the players who have not tried this clue. Each player gets one attempt per clue: the server keeps everyone in `missedPlayerIds` out (status `LOSER`, buzzes ignored) until the next clue, including after `host:cancelBuzz`.

### Daily Double Flow

1. Host clicks DD clue → `host:openClue` (phase becomes DAILY_DOUBLE)
2. Host selects the player → `host:setDailyDoubleConfig({ playerId, wager: null })`
3. Player locks a wager on their phone → `player:submitDailyDoubleWager` (or the host enters it if the phone is offline)
4. Host shows the clue with that wager → `host:setDailyDoubleConfig({ playerId, wager })`
5. Player answers, host judges → `host:resolveDailyDouble(true/false)`
6. Score updated, return to BOARD

### Final Jeopardy Flow

1. Host starts Final Jeopardy → `host:startRound({ round: 'FINAL_JEOPARDY' })` (the loaded game's Final category; a sample game sends `categories`)
2. Players see category, enter wagers → `player:submitWager`
3. Host reveals clue
4. Players enter answers → `player:submitFinalAnswer`
5. Host enters reveal phase → `host:setFinalRevealPhase`
6. Host reveals each player → `host:revealPlayerFinal(playerId)`
7. Host judges each answer → `host:handleJudgment(true/false)`

## Troubleshooting

### Connection Issues

- Check that backend is running on port 3000
- Verify VITE_SOCKET_URL in .env matches backend
- Check browser console for connection errors
- Ensure firewall allows WebSocket connections

### State Not Updating

- Verify all clients are in the same game room
- Check that gameId is consistent across emits
- Look for socket event listener errors in console

### Buzzer Timing Issues

- Check both the room's `earlyBuzzPenaltyDuration` and any per-player `boosts.lockoutMs` override. Off (0) clears an active lockout too.
- Check system clock synchronization across clients
- Network latency may affect buzzer fairness

## Development Tips

- Use browser dev tools Network tab to inspect Socket.IO frames
- Add `socket.on('*', (event, data) => console.log(event, data))` for debugging
- Use the [multiplayer lab](../README.md#rehearse-a-multiplayer-game) (`/#/lab`, Vite dev or an opt-in test build) for independent player sockets and identities. Leave the name blank to test manual sign-in with a single seat.

## Future Enhancements

- [ ] Add authentication for host role
- [ ] Implement spectator mode
- [ ] Add chat functionality
- [ ] Game replay/history
- [ ] Mobile-optimized player view
- [ ] Sound effects and animations
- [ ] Multi-room lobby system
- [ ] Persistent leaderboards
