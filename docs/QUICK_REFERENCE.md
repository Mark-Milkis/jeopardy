# 🎮 Jeopardy Pro v2 - Quick Reference

## 🚀 Start Servers

```bash
# Terminal 1 - Backend
cd /workspaces/jeopardy
npm start

# Terminal 2 - Frontend  
cd /workspaces/jeopardy/client/src
npm run dev
```

## 🔗 URLs

| Service | URL | Purpose |
|---------|-----|---------|
| Backend | http://localhost:3000 | Socket.IO server + API |
| Build details | http://localhost:3000/api/version | Version, commit, branch and build date |
| Frontend | http://localhost:5173 | React app |
| Test Page | http://localhost:3000/socket-test.html | Socket.IO testing |
| Host View | http://localhost:5173/#/host | Game control panel |
| Player View | http://localhost:5173/#/play | Buzzer interface |
| Board View | http://localhost:5173/#/board | Display board |
| Multiplayer lab | http://localhost:5173/#/lab | [Rehearse with players and bots](../README.md#rehearse-a-multiplayer-game) (Vite dev or build with `VITE_ENABLE_LAB=true`) |

## Versions

Check the home footer, **Game menu → About** on the host, or `npm run version:info` in a checkout. Only a pushed `vX.Y.Z` Git tag starts a [release](VERSIONING.md#publish-a-release). Between tags, builds show the next patch with a `dev` suffix, commit count and short SHA.

## 📡 Socket.IO Events

### Player → Server
```javascript
socket.emit('game:join', { gameId, playerName })
socket.emit('player:buzz', { gameId, playerId })
socket.emit('player:submitWager', { gameId, playerId, amount }) // Final Jeopardy
socket.emit('player:submitDailyDoubleWager', { gameId, playerId, amount }, ack) // ack({ ok, amount } | { ok: false, reason, min, max })
socket.emit('player:submitFinalAnswer', { gameId, playerId, answer })
```

### Host → Server
```javascript
socket.emit('host:openClue', { gameId, clueId })
socket.emit('host:armBuzzers', { gameId })
socket.emit('host:handleJudgment', { gameId, correct })
socket.emit('host:closeClue', { gameId })
socket.emit('host:startRound', { gameId, round, categories }) // omit categories to play the loaded game's round
socket.emit('host:loadGame', { gameId, game: { id, title }, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } }, ack) // players stay, scores reset
socket.emit('host:resetGame', { gameId, keepPlayers })
```

### Server → All Clients
```javascript
socket.on('gameState:update', (gameState) => { ... })
socket.on('player:joined', ({ playerId, player }) => { ... })
socket.on('player:earlyBuzz', ({ playerId, penaltyDuration }) => { ... })
```

## 🎯 Game Flow

### 1. Start Game
1. Host opens http://localhost:5173/#/host
2. Players open http://localhost:5173/#/play
3. Players enter names and join
4. Host loads game categories

### 2. Standard Clue
1. Host clicks clue → `host:openClue`
2. Host reads question
3. Host clicks "Arm Buzzers" → `host:armBuzzers`
4. Player clicks buzz → `player:buzz`
5. Host judges → `host:handleJudgment(correct)`

### 3. Daily Double
1. Host clicks DD clue (yellow indicator)
2. Host selects the player → `host:setDailyDoubleConfig({ playerId, wager: null })`
3. Player locks a wager on their phone → `player:submitDailyDoubleWager` ($5 to the larger of their score and $1,000, or $2,000 in Double Jeopardy!). If their phone is offline, the host enters it instead.
4. Host shows the clue → `host:setDailyDoubleConfig({ playerId, wager })`
5. Host judges → `host:resolveDailyDouble(correct)`

### 4. Final Jeopardy
1. Host clicks "Start Final Jeopardy"
2. Players enter wagers → `player:submitWager`
3. Host reveals clue
4. Players enter answers → `player:submitFinalAnswer`
5. Host reveals each player → `host:revealPlayerFinal`
6. Host judges each → `host:handleJudgment`

## 🔧 Configuration

### Frontend (.env)
```bash
VITE_SOCKET_URL=http://localhost:3000
```

### Backend (app.js)
```javascript
const port = process.env.PORT || 3000;
```

## 📦 Dependencies

### Backend
- express (4.x)
- socket.io (~1.3.6)
- uuid (13.x)

### Frontend
- react (18.2)
- socket.io-client (latest)
- react-router-dom (6.x)
- typescript (5.8)

## 🐛 Troubleshooting

### Not Connecting
- Check backend is running on port 3000
- Verify VITE_SOCKET_URL in .env
- Check browser console for errors
- Try test page: http://localhost:3000/socket-test.html

### State Not Syncing
- Verify all clients in same gameId
- Check browser console for socket events
- Use test page to see event log

### Buzzer Issues
- Ensure buzzers are armed (`host:armBuzzers`)
- Check for early buzz penalties (3s default)
- Verify player is joined (has playerId)

## 📚 Documentation

| File | Description |
|------|-------------|
| [README_SOCKETS.md](README_SOCKETS.md) | Complete Socket.IO guide |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture diagrams |
| [IMPLEMENTATION_COMPLETE.md](IMPLEMENTATION_COMPLETE.md) | Implementation summary |
| [client/src/README.md](client/src/README.md) | Frontend quick start |

## 🎨 Game State

```typescript
{
  gameId: 'default',
  phase: 'BOARD' | 'CLUE' | 'DAILY_DOUBLE' | 'FINAL_JEOPARDY' | 'FINAL_REVEAL',
  round: 'JEOPARDY' | 'DOUBLE_JEOPARDY' | 'FINAL_JEOPARDY',
  categories: Category[],
  players: Player[],
  activeClueId: string | null,
  activePlayerId: string | null,
  buzzersOpen: boolean,
  earlyBuzzPenaltyDuration: 3000  // ms
}
```

## ⌨️ Testing Commands

```bash
# Check backend logs
tail -f /workspaces/jeopardy/logs/*.log

# Test socket connection
curl http://localhost:3000/socket.io/?EIO=3&transport=polling

# Build frontend for production
cd client/src && npm run build

# Run with different port
PORT=4000 node app.js
```

## 🔐 Security Notes

- ⚠️ No authentication by default
- ⚠️ State stored in-memory (not persistent)
- ⚠️ CORS open in development
- 💡 Add auth layer for production
- 💡 Use Redis for persistent state

## 📊 Performance

- 🚀 WebSocket latency: ~10-50ms
- 🚀 Supports 50+ concurrent players
- 🚀 State updates: ~60fps capable
- 💡 For scale: Use Socket.IO Redis adapter

## ✅ Checklist

### Development
- [x] Backend running
- [x] Frontend running  
- [x] Socket.IO connected
- [x] Players can join
- [x] Buzzers work
- [ ] Full game tested

### Production
- [ ] CORS configured
- [ ] HTTPS/WSS enabled
- [ ] Authentication added
- [ ] Redis state storage
- [ ] Error logging
- [ ] Monitoring setup

---

**Need Help?**
- Check [README_SOCKETS.md](README_SOCKETS.md) for details
- Use test page: http://localhost:3000/socket-test.html
- Review browser console for socket events
