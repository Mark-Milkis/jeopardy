/**
 * Game Socket.IO Handler for Jeopardy Pro v2
 * Manages real-time game state synchronization between host, players, and board views
 */

const { v4: uuidv4 } = require('uuid');

// Game state storage (in-memory, can be moved to Redis/DB later)
const games = new Map();

// Library games loaded into a room: all three rounds, by room. Kept on the server (outside the broadcast state)
// so a host refresh can still start Double Jeopardy! and Final Jeopardy! from the same game.
const loadedGames = new Map();
const ROUNDS = ['JEOPARDY', 'DOUBLE_JEOPARDY', 'FINAL_JEOPARDY'];
const cloneCategories = (categories) => JSON.parse(JSON.stringify(categories || []));

// Latency mitigation constants
const BUZZ_ARBITRATION_WINDOW_MS = 50;  // Collect buzzes for this long before picking a winner
const EARLY_BUZZ_TOLERANCE_MS = 50;     // Grace period to avoid false penalties from clock drift
const BUZZ_TIMESTAMP_MAX_SKEW_MS = 500; // Anti-cheat: reject client timestamps this far off server time

// Daily Double wager limits: $5 up to the player's score, or the round's top clue value if that is more
const DAILY_DOUBLE_MIN_WAGER = 5;
function dailyDoubleMaxWager(game, player) {
  return Math.max(player.score, game.round === 'DOUBLE_JEOPARDY' ? 2000 : 1000);
}

// Enums matching frontend types
const GamePhase = {
  BOARD: 'BOARD',
  CLUE: 'CLUE',
  DAILY_DOUBLE: 'DAILY_DOUBLE',
  ROUND_END: 'ROUND_END',
  FINAL_JEOPARDY: 'FINAL_JEOPARDY',
  FINAL_REVEAL: 'FINAL_REVEAL',
  GAME_OVER: 'GAME_OVER'
};

const BuzzerStatus = {
  IDLE: 'IDLE',
  LOCKED: 'LOCKED',
  ARMED: 'ARMED',
  WINNER: 'WINNER',
  LOSER: 'LOSER'
};

// Default game state factory
function createDefaultGameState(gameId = 'default') {
  return {
    gameId,
    phase: GamePhase.BOARD,
    round: 'JEOPARDY',
    categories: [],
    activeClueId: null,
    buzzersOpen: false,
    activePlayerId: null,
    players: [],
    lastBuzzTime: 0,
    earlyBuzzPenaltyDuration: 3000,
    dailyDoublePlayerId: null,
    dailyDoubleWager: null,          // Confirmed wager; the clue shows once this is set
    dailyDoubleSubmittedWager: null, // Wager the player locked on their own device, waiting for the host to show the clue
    showScoresOnBoard: false, // Host setting: show the score strip on the audience board
    showControl: true,        // Host setting: show who has control of the board
    controlPlayerId: null,    // Last player to answer correctly (picks the next clue)
    missedPlayerIds: [],      // Players who answered the current clue incorrectly; one attempt per clue, so they stay out until the next clue
    armTimestamp: null,   // Server time when buzzers were last armed
    pendingWinner: null,  // { playerId, effectiveBuzzTime } during arbitration window
    loadedGame: null,     // { id, title, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } as category counts } for a library game
  };
}

// A new game in the same room: board and buzzer settings belong to the host, so they carry over.
// With keepPlayers everyone stays connected with their score and answers cleared.
function freshGameFrom(previous, gameId, keepPlayers) {
  const newGame = createDefaultGameState(gameId);
  newGame.showScoresOnBoard = previous.showScoresOnBoard;
  newGame.showControl = previous.showControl;
  newGame.earlyBuzzPenaltyDuration = previous.earlyBuzzPenaltyDuration;
  if (keepPlayers) {
    newGame.players = previous.players.map(p => ({
      id: p.id,
      name: p.name,
      score: 0,
      buzzerStatus: BuzzerStatus.IDLE,
      avatar: p.avatar,
      lockedOutUntil: 0,
      isConnected: p.isConnected,
      socketId: p.socketId
    }));
  }
  return newGame;
}

// Get or create game
function getGame(gameId) {
  if (!games.has(gameId)) {
    games.set(gameId, createDefaultGameState(gameId));
  }
  return games.get(gameId);
}

// Broadcast game state to all clients in the game room
function broadcastGameState(io, gameId) {
  const game = getGame(gameId);
  io.to(gameId).emit('gameState:update', game);
}

// Finalize the buzzer winner after the arbitration window has closed.
// By delaying the broadcast we avoid a "winner flip" when two buzzes arrive
// within milliseconds of each other.
function finalizeWinner(io, gameId) {
  const game = getGame(gameId);
  if (!game.pendingWinner || !game.buzzersOpen) return;

  const { playerId } = game.pendingWinner;
  game.buzzersOpen = false;
  game.activePlayerId = playerId;
  game.lastBuzzTime = game.pendingWinner.effectiveBuzzTime;
  game.pendingWinner = null;

  const winner = game.players.find(p => p.id === playerId);
  game.players.forEach(p => {
    p.buzzerStatus = p.id === playerId ? BuzzerStatus.WINNER : BuzzerStatus.LOSER;
  });

  console.log(`Winner after arbitration: ${winner ? winner.name : playerId}`);
  broadcastGameState(io, gameId);
}

module.exports = function(io) {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);
    
    let currentGameId = 'default';
    let currentPlayerId = null;
    
    // Join a game room
    socket.on('game:join', ({ gameId = 'default', playerName = null }) => {
      currentGameId = gameId;
      socket.join(gameId);
      
      const game = getGame(gameId);
      
      // If playerName provided, add player to game
      if (playerName) {
        // Check for duplicate names (case-insensitive, only among connected players)
        const nameExists = game.players.some(p => 
          p.name.toLowerCase() === playerName.toLowerCase() && p.isConnected
        );
        if (nameExists) {
          socket.emit('player:joinFailed', { 
            reason: `Player name "${playerName}" is already in use` 
          });
          socket.emit('gameState:update', game);
          return;
        }
        
        const newPlayer = {
          id: uuidv4(),
          name: playerName,
          score: 0,
          buzzerStatus: BuzzerStatus.IDLE,
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${playerName}`,
          lockedOutUntil: 0,
          isConnected: true,
          socketId: socket.id
        };
        
        game.players.push(newPlayer);
        currentPlayerId = newPlayer.id;
        
        console.log(`Player ${playerName} (${newPlayer.id}) joined game ${gameId}`);
        
        // Send player their ID
        socket.emit('player:joined', { playerId: newPlayer.id, player: newPlayer });
      }
      
      // Send current game state to the joining client
      socket.emit('gameState:update', game);
      
      // Notify all clients that a player joined
      if (playerName) {
        broadcastGameState(io, gameId);
      }
    });
    
    // Handle player reconnection
    socket.on('player:reconnect', ({ gameId, playerId, playerName }) => {
      currentGameId = gameId;
      socket.join(gameId);
      
      const game = getGame(gameId);
      const existingPlayer = game.players.find(p => p.id === playerId);
      
      if (existingPlayer) {
        // Player found - reconnect them
        existingPlayer.isConnected = true;
        existingPlayer.socketId = socket.id;
        currentPlayerId = playerId;
        
        console.log(`Player ${playerName} (${playerId}) reconnected to game ${gameId}`);
        
        // Send confirmation to the reconnecting player
        socket.emit('player:reconnected', { playerId, player: existingPlayer });
        
        // Send current game state
        socket.emit('gameState:update', game);
        
        // Notify all clients about the reconnection
        broadcastGameState(io, gameId);
      } else {
        // Player not found - session expired or invalid
        console.log(`Reconnection failed: Player ${playerId} not found in game ${gameId}`);
        socket.emit('player:reconnectFailed', { 
          reason: 'Player session not found. Please join as a new player.' 
        });
      }
    });
    
    // Handle player rejoining as a disconnected player by name
    socket.on('player:rejoinAs', ({ gameId, playerId }) => {
      currentGameId = gameId;
      socket.join(gameId);
      
      const game = getGame(gameId);
      const existingPlayer = game.players.find(p => p.id === playerId && !p.isConnected);
      
      if (existingPlayer) {
        // Player found and is disconnected - reconnect them
        existingPlayer.isConnected = true;
        existingPlayer.socketId = socket.id;
        currentPlayerId = playerId;
        
        console.log(`Player ${existingPlayer.name} (${playerId}) rejoined game ${gameId}`);
        
        // Send confirmation to the reconnecting player
        socket.emit('player:joined', { playerId, player: existingPlayer });
        
        // Send current game state
        socket.emit('gameState:update', game);
        
        // Notify all clients about the rejoin
        broadcastGameState(io, gameId);
      } else {
        // Player not found or already connected
        socket.emit('player:rejoinFailed', { 
          reason: 'Player not available or already connected.' 
        });
      }
    });
    
    // Clock synchronisation — client sends its local time, server echoes it back
    // alongside server time so the client can compute its clock offset.
    socket.on('sync:ping', ({ clientTime, seq }) => {
      socket.emit('sync:pong', { clientTime, serverTime: Date.now(), seq });
    });

    // Player actions
    socket.on('player:buzz', ({ gameId, playerId, buzzTimestamp }) => {
      const game = getGame(gameId);

      // 1. If someone already won (is answering), ignore
      if (game.activePlayerId) {
        return;
      }

      const player = game.players.find(p => p.id === playerId);
      if (!player) return;

      // One attempt per clue: a player who already answered this clue incorrectly cannot buzz again until the next clue
      if (game.missedPlayerIds.includes(playerId)) return;

      // 2. Check for lockout/penalty
      const now = Date.now();
      if (player.lockedOutUntil && player.lockedOutUntil > now) {
        socket.emit('player:lockedOut', { playerId, remainingTime: player.lockedOutUntil - now });
        return;
      }

      // 3. Validate and resolve the effective buzz time.
      //    The client sends its clock-offset-adjusted estimate of server time.
      //    We accept it only if it is within BUZZ_TIMESTAMP_MAX_SKEW_MS of our
      //    own clock to guard against cheating or extreme drift.
      const isClientTimestampValid =
        typeof buzzTimestamp === 'number' &&
        Math.abs(buzzTimestamp - now) <= BUZZ_TIMESTAMP_MAX_SKEW_MS;
      const effectiveBuzzTime = isClientTimestampValid ? buzzTimestamp : now;

      // 4. Early buzz detection (buzzing before buzzers are armed).
      //    Use armTimestamp if available so that clock-offset-adjusted timestamps
      //    are compared fairly; fall back to the simple !buzzersOpen check.
      if (!game.buzzersOpen && game.activeClueId && game.phase === GamePhase.CLUE && game.round !== 'FINAL_JEOPARDY') {
        const isEarlyBuzz = game.armTimestamp !== null
          ? effectiveBuzzTime < (game.armTimestamp - EARLY_BUZZ_TOLERANCE_MS)
          : true; // buzzersOpen is false and no armTimestamp — definitely early
        if (isEarlyBuzz) {
          player.lockedOutUntil = now + game.earlyBuzzPenaltyDuration;
          socket.emit('player:earlyBuzz', { playerId, penaltyDuration: game.earlyBuzzPenaltyDuration });
          broadcastGameState(io, gameId);
          return;
        }
        // If buzzTimestamp is just inside the tolerance window, fall through to
        // the valid-buzz path below (buzzers may have opened in transit).
      }

      // 5. Valid buzz — collect within the arbitration window, then pick winner.
      //    This prevents "winner flip" when two players buzz within ~50 ms of
      //    each other: we delay the broadcast and keep the earliest timestamp.
      if (game.buzzersOpen) {
        if (game.pendingWinner === null) {
          // First buzz in this round — set as tentative winner and start timer
          game.pendingWinner = { playerId, effectiveBuzzTime };
          setTimeout(() => finalizeWinner(io, gameId), BUZZ_ARBITRATION_WINDOW_MS);
          console.log(`Player ${player.name} buzzed first (arbitrating…)`);
        } else if (effectiveBuzzTime < game.pendingWinner.effectiveBuzzTime) {
          // Earlier timestamp arrived before the window closed — update winner
          game.pendingWinner = { playerId, effectiveBuzzTime };
          console.log(`Player ${player.name} takes the lead with earlier timestamp`);
        }
        // Later timestamps are silently ignored — the setTimeout will finalize
      }
    });
    
    socket.on('player:submitWager', ({ gameId, playerId, amount }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player) {
        player.wager = amount;
        broadcastGameState(io, gameId);
      }
    });
    
    /**
     * Daily Double wager from the player's own device.
     *   emit('player:submitDailyDoubleWager', { gameId, playerId, amount }, ack?)
     * Accepted only while the game is in DAILY_DOUBLE, from the player the host picked, before the host shows the clue.
     * `amount` must be a whole number from $5 to max(player score, $1,000 in Jeopardy! or $2,000 in Double Jeopardy!).
     * The player can resend to change it. On success the server stores it as `dailyDoubleSubmittedWager` and broadcasts;
     * the host then shows the clue with host:setDailyDoubleConfig, which sets `dailyDoubleWager`.
     * Result: ack({ ok: true, amount }) or ack({ ok: false, reason, min, max }); a rejection is also emitted to the
     * sender as 'player:dailyDoubleWagerRejected' { reason, min, max }.
     */
    socket.on('player:submitDailyDoubleWager', ({ gameId, playerId, amount } = {}, ack) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      const reply = typeof ack === 'function' ? ack : () => {};
      const reject = (reason, max) => {
        const result = { ok: false, reason, min: DAILY_DOUBLE_MIN_WAGER, max };
        reply(result);
        socket.emit('player:dailyDoubleWagerRejected', { reason, min: result.min, max });
      };

      if (!player) return reject('Player not found.', null);
      if (currentGameId !== gameId || currentPlayerId !== playerId || player.socketId !== socket.id || !player.isConnected) {
        return reject('Submit the wager from the selected player’s connected device.', null);
      }
      const max = dailyDoubleMaxWager(game, player);
      if (game.phase !== GamePhase.DAILY_DOUBLE || game.dailyDoublePlayerId !== playerId) {
        return reject('There is no Daily Double waiting for your wager.', max);
      }
      if (game.dailyDoubleWager !== null && game.dailyDoubleWager !== undefined) {
        return reject('The host has already shown the clue.', max);
      }
      if (!Number.isInteger(amount) || amount < DAILY_DOUBLE_MIN_WAGER || amount > max) {
        return reject(`Wager a whole number of dollars from $${DAILY_DOUBLE_MIN_WAGER} to $${max.toLocaleString('en-US')}.`, max);
      }

      game.dailyDoubleSubmittedWager = amount;
      reply({ ok: true, amount });
      console.log(`Daily Double wager from ${player.name}: ${amount}`);
      broadcastGameState(io, gameId);
    });

    socket.on('player:submitFinalAnswer', ({ gameId, playerId, answer }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player) {
        player.finalAnswer = answer;
        broadcastGameState(io, gameId);
      }
    });
    
    // Handle socket disconnection
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
      
      // Mark player as disconnected but don't remove them
      if (currentPlayerId && currentGameId) {
        const game = getGame(currentGameId);
        const player = game.players.find(p => p.id === currentPlayerId);
        
        if (player && player.socketId === socket.id) {
          player.isConnected = false;
          player.socketId = null;
          console.log(`Player ${player.name} (${currentPlayerId}) marked as disconnected`);
          broadcastGameState(io, currentGameId);
        }
      }
    });
    
    // Host actions
    socket.on('host:openClue', ({ gameId, clueId }) => {
      const game = getGame(gameId);
      
      // Find clue to check if Daily Double
      let isDailyDouble = false;
      game.categories.forEach(cat => {
        const clue = cat.clues.find(c => c.id === clueId);
        if (clue?.isDailyDouble) isDailyDouble = true;
      });
      
      game.phase = isDailyDouble ? GamePhase.DAILY_DOUBLE : GamePhase.CLUE;
      game.activeClueId = clueId;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      game.missedPlayerIds = [];
      game.armTimestamp = null;
      game.pendingWinner = null;

      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.LOCKED;
        p.lockedOutUntil = 0;
      });
      
      console.log(`Clue ${clueId} opened (Daily Double: ${isDailyDouble})`);
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:closeClue', ({ gameId }) => {
      const game = getGame(gameId);
      
      // Mark clue as completed
      game.categories.forEach(cat => {
        cat.clues.forEach(c => {
          if (c.id === game.activeClueId) {
            c.isCompleted = true;
          }
        });
      });
      
      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      game.missedPlayerIds = [];
      game.armTimestamp = null;
      game.pendingWinner = null;

      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.IDLE;
      });

      broadcastGameState(io, gameId);
    });

    socket.on('host:armBuzzers', ({ gameId }) => {
      const game = getGame(gameId);
      const now = Date.now();

      game.buzzersOpen = true;
      game.armTimestamp = now;  // Record when buzzers opened for timestamp-based early-buzz checks
      game.pendingWinner = null;
      
      game.players.forEach(p => {
        const isOut = game.missedPlayerIds.includes(p.id); // Already tried this clue
        const isPenalized = p.lockedOutUntil && p.lockedOutUntil > now;
        p.buzzerStatus = isOut ? BuzzerStatus.LOSER : isPenalized ? BuzzerStatus.LOCKED : BuzzerStatus.ARMED;
        
        // Schedule penalty release
        if (isPenalized && !isOut) {
          const delay = p.lockedOutUntil - now;
          setTimeout(() => {
            const currentGame = getGame(gameId);
            if (currentGame.buzzersOpen && !currentGame.activePlayerId) {
              const player = currentGame.players.find(pl => pl.id === p.id);
              if (player && !currentGame.missedPlayerIds.includes(player.id)) {
                player.buzzerStatus = BuzzerStatus.ARMED;
                broadcastGameState(io, gameId);
              }
            }
          }, delay);
        }
      });
      
      console.log(`Buzzers armed for game ${gameId}`);
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:handleJudgment', ({ gameId, correct }) => {
      const game = getGame(gameId);
      
      if (!game.activePlayerId) return;
      
      const player = game.players.find(p => p.id === game.activePlayerId);
      if (!player) return;
      
      // If in Final Reveal and already judged, ignore
      if (game.round === 'FINAL_JEOPARDY' && player.isFinalAnswerJudged) {
        return;
      }
      
      let value = 0;
      
      if (game.round === 'FINAL_JEOPARDY') {
        // In FJ, use player's wager
        value = player.wager || 0;
      } else {
        // Standard round
        game.categories.forEach(cat => {
          const clue = cat.clues.find(c => c.id === game.activeClueId);
          if (clue) value = clue.value;
        });
      }
      
      // Update score
      player.score = correct ? player.score + value : player.score - value;
      
      // Phase transition based on judgment
      if (game.round === 'FINAL_JEOPARDY') {
        player.isFinalAnswerJudged = true;
        player.finalAnswerCorrect = correct;
        // Stay in FINAL_REVEAL
      } else {
        // Normal gameplay
        if (correct) {
          game.controlPlayerId = player.id;
          game.missedPlayerIds = [];

          // Mark clue completed and return to board
          game.categories.forEach(cat => {
            cat.clues.forEach(c => {
              if (c.id === game.activeClueId) {
                c.isCompleted = true;
              }
            });
          });
          
          game.phase = GamePhase.BOARD;
          game.activeClueId = null;
          game.buzzersOpen = false;
          game.activePlayerId = null;
          
          game.players.forEach(p => {
            p.buzzerStatus = BuzzerStatus.IDLE;
          });
        } else {
          // Wrong answer - reopen buzzers for everyone who has not tried this clue yet.
          // Each player gets one attempt per clue, so earlier misses stay out too.
          if (!game.missedPlayerIds.includes(player.id)) game.missedPlayerIds.push(player.id);
          game.buzzersOpen = true;
          game.activePlayerId = null;
          
          game.players.forEach(p => {
            p.buzzerStatus = game.missedPlayerIds.includes(p.id) ? BuzzerStatus.LOSER : BuzzerStatus.ARMED;
          });
        }
      }
      
      console.log(`Judgment for ${player.name}: ${correct ? 'Correct' : 'Wrong'} (${value})`);
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:cancelBuzz', ({ gameId }) => {
      const game = getGame(gameId);
      game.buzzersOpen = true;
      game.activePlayerId = null;
      
      // The cancelled buzz costs nothing, but players who already missed this clue stay out
      game.players.forEach(p => {
        p.buzzerStatus = game.missedPlayerIds.includes(p.id) ? BuzzerStatus.LOSER : BuzzerStatus.ARMED;
      });
      
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:updateScore', ({ gameId, playerId, delta }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player) {
        player.score += delta;
        broadcastGameState(io, gameId);
      }
    });
    
    socket.on('host:skipClue', ({ gameId }) => {
      const game = getGame(gameId);
      
      // Mark clue as completed
      game.categories.forEach(cat => {
        cat.clues.forEach(c => {
          if (c.id === game.activeClueId) {
            c.isCompleted = true;
          }
        });
      });
      
      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      game.missedPlayerIds = [];
      
      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.IDLE;
      });
      
      broadcastGameState(io, gameId);
    });
    
    // Host: undo opening a clue nobody has answered yet. Nothing is marked as played.
    socket.on('host:returnToBoard', ({ gameId }) => {
      const game = getGame(gameId);
      if (game.round === 'FINAL_JEOPARDY') return;
      if (game.phase !== GamePhase.CLUE && game.phase !== GamePhase.DAILY_DOUBLE) return;

      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      game.missedPlayerIds = [];
      game.armTimestamp = null;
      game.pendingWinner = null;

      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.IDLE;
        p.lockedOutUntil = 0;
      });

      broadcastGameState(io, gameId);
    });

    // Host picks the Daily Double player (wager null), then shows the clue with the confirmed wager. A wager the
    // player submitted from their device belongs to that player only, so picking someone else discards it.
    socket.on('host:setDailyDoubleConfig', ({ gameId, playerId, wager }) => {
      const game = getGame(gameId);
      if (playerId !== game.dailyDoublePlayerId) game.dailyDoubleSubmittedWager = null;
      game.dailyDoublePlayerId = playerId;
      game.dailyDoubleWager = wager;
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:resolveDailyDouble', ({ gameId, correct }) => {
      const game = getGame(gameId);
      
      if (!game.dailyDoublePlayerId || game.dailyDoubleWager === null || game.dailyDoubleWager === undefined) {
        return;
      }
      
      const player = game.players.find(p => p.id === game.dailyDoublePlayerId);
      if (player) {
        player.score = correct ? player.score + game.dailyDoubleWager : player.score - game.dailyDoubleWager;
      }
      
      // Mark completed
      game.categories.forEach(cat => {
        cat.clues.forEach(c => {
          if (c.id === game.activeClueId) {
            c.isCompleted = true;
          }
        });
      });
      
      if (player) game.controlPlayerId = player.id; // The Daily Double player keeps control either way

      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:startRound', ({ gameId, round, categories }) => {
      const game = getGame(gameId);
      const stored = loadedGames.get(gameId);
      
      game.round = round;
      // Without categories, play this round from the loaded game (fresh copy, nothing played yet).
      // Explicit categories are a sample or custom round, which replaces any loaded game.
      if (Array.isArray(categories)) {
        game.categories = categories;
        game.loadedGame = null;
        loadedGames.delete(gameId);
      } else {
        game.categories = stored ? cloneCategories(stored[round]) : [];
      }
      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      game.controlPlayerId = null;
      game.missedPlayerIds = [];
      
      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.IDLE;
        p.lockedOutUntil = 0;
        if (round === 'FINAL_JEOPARDY') {
          p.wager = undefined;
          p.finalAnswer = undefined;
          p.isFinalAnswerJudged = false;
          p.finalAnswerCorrect = undefined;
        }
      });
      
      console.log(`Started ${round} round for game ${gameId}`);
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:setFinalRevealPhase', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.FINAL_REVEAL;
      game.activePlayerId = null;
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:revealPlayerFinal', ({ gameId, playerId }) => {
      const game = getGame(gameId);
      game.activePlayerId = playerId;
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:updateSettings', ({ gameId, settings }) => {
      const game = getGame(gameId);
      Object.assign(game, settings);
      broadcastGameState(io, gameId);
    });
    
    // Host: Remove a player from the game
    socket.on('host:removePlayer', ({ gameId, playerId }) => {
      const game = getGame(gameId);
      const playerIndex = game.players.findIndex(p => p.id === playerId);
      
      if (playerIndex !== -1) {
        const removedPlayer = game.players[playerIndex];
        game.players.splice(playerIndex, 1);
        
        // If removed player was active, clear active player
        if (game.activePlayerId === playerId) {
          game.activePlayerId = null;
        }
        if (game.controlPlayerId === playerId) game.controlPlayerId = null;
        game.missedPlayerIds = game.missedPlayerIds.filter(id => id !== playerId);
        
        console.log(`Player ${removedPlayer.name} (${playerId}) removed from game ${gameId}`);
        broadcastGameState(io, gameId);
      }
    });
    
    // Host: Rename a player
    socket.on('host:renamePlayer', ({ gameId, playerId, newName }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      
      if (!player) {
        socket.emit('host:renamePlayerFailed', { 
          playerId,
          reason: 'Player not found' 
        });
        return;
      }
      
      // Check for duplicate names (case-insensitive), excluding current player
      const nameExists = game.players.some(p => 
        p.id !== playerId && p.name.toLowerCase() === newName.toLowerCase()
      );
      
      if (nameExists) {
        socket.emit('host:renamePlayerFailed', { 
          playerId,
          reason: `Player name "${newName}" is already in use` 
        });
        return;
      }
      
      const oldName = player.name;
      player.name = newName;
      player.avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${newName}`;
      
      console.log(`Player ${oldName} renamed to ${newName} (${playerId}) in game ${gameId}`);
      broadcastGameState(io, gameId);
    });
    
    // Host: Add a new player manually
    socket.on('host:addPlayer', ({ gameId, playerName }) => {
      const game = getGame(gameId);
      
      // Check for duplicate names (case-insensitive)
      const nameExists = game.players.some(p => 
        p.name.toLowerCase() === playerName.toLowerCase()
      );
      
      if (nameExists) {
        socket.emit('host:addPlayerFailed', { 
          reason: `Player name "${playerName}" is already in use` 
        });
        return;
      }
      
      const newPlayer = {
        id: uuidv4(),
        name: playerName,
        score: 0,
        buzzerStatus: BuzzerStatus.IDLE,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${playerName}`,
        lockedOutUntil: 0,
        isConnected: false, // Not connected yet (manually added)
        socketId: null
      };
      
      game.players.push(newPlayer);
      
      console.log(`Player ${playerName} (${newPlayer.id}) manually added to game ${gameId}`);
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:resetGame', ({ gameId, keepPlayers = false }) => {
      const newGame = freshGameFrom(getGame(gameId), gameId, keepPlayers);
      loadedGames.delete(gameId);
      games.set(gameId, newGame);
      console.log(`Game ${gameId} reset`);
      broadcastGameState(io, gameId);
    });

    /**
     * Load a library game into the room.
     *   emit('host:loadGame', { gameId, game: { id, title }, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } }, ack?)
     * Each round is a Category[]. It is a new game: every player stays with their score reset to $0, and the board
     * settings are kept. The server keeps all three rounds, so host:startRound without categories (and a host refresh)
     * uses them. Starts the first round that has categories. ack({ ok: true, players, round }) or ack({ ok: false, reason }).
     */
    socket.on('host:loadGame', ({ gameId, game: meta = {}, rounds = {} } = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      const stored = {};
      ROUNDS.forEach(r => { stored[r] = Array.isArray(rounds[r]) ? cloneCategories(rounds[r]) : []; });
      const first = ROUNDS.find(r => stored[r].length > 0);
      if (!first) return reply({ ok: false, reason: 'This game has no categories.' });

      const game = freshGameFrom(getGame(gameId), gameId, true);
      game.loadedGame = {
        id: String(meta.id ?? ''),
        title: String(meta.title || 'Untitled game'),
        rounds: { JEOPARDY: stored.JEOPARDY.length, DOUBLE_JEOPARDY: stored.DOUBLE_JEOPARDY.length, FINAL_JEOPARDY: stored.FINAL_JEOPARDY.length }
      };
      game.round = first;
      game.categories = cloneCategories(stored[first]);
      loadedGames.set(gameId, stored);
      games.set(gameId, game);

      console.log(`Loaded "${game.loadedGame.title}" into game ${gameId} with ${game.players.length} players`);
      reply({ ok: true, players: game.players.length, round: first });
      broadcastGameState(io, gameId);
    });
    
    socket.on('host:endRound', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.ROUND_END;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      console.log(`Round ended for game ${gameId}, showing scores`);
      broadcastGameState(io, gameId);
    });
    
    // Back to board: reopen the current round from the round-end screen (for example after "End round early").
    // Clues already played stay played and control is unchanged.
    socket.on('host:continueFromRoundEnd', ({ gameId }) => {
      const game = getGame(gameId);
      if (game.phase !== GamePhase.ROUND_END) return;
      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.players.forEach(p => {
        p.buzzerStatus = BuzzerStatus.IDLE;
      });
      console.log(`Back to the board from round end for game ${gameId}`);
      broadcastGameState(io, gameId);
    });

    socket.on('host:endGame', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.GAME_OVER;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      console.log(`Game ${gameId} ended, showing final scores`);
      broadcastGameState(io, gameId);
    });
    
    // Debug: Get current game state
    socket.on('debug:getGameState', ({ gameId }) => {
      const game = getGame(gameId);
      socket.emit('debug:gameState', game);
    });
  });
  
  return io;
};
