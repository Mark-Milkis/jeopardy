/**
 * Game Socket.IO Handler for Jeopardy Pro v2
 * Manages real-time game state synchronization between host, players, and board views
 */

const { randomInt } = require('node:crypto');
const { v4: uuidv4 } = require('uuid');

const createRooms = require('./rooms');
const { updateBoosts, incorrectCost } = require('./boosts');
const ROUNDS = ['JEOPARDY', 'DOUBLE_JEOPARDY', 'FINAL_JEOPARDY'];
const cloneCategories = (categories) => JSON.parse(JSON.stringify(categories || []));

// Latency mitigation constants
const BUZZ_ARBITRATION_WINDOW_MS = 50;  // Collect buzzes for this long before picking a winner
const EARLY_BUZZ_TOLERANCE_MS = 50;     // Grace period to avoid false penalties from clock drift
const BUZZ_TIMESTAMP_MAX_SKEW_MS = 500; // Anti-cheat: reject client timestamps this far off server time

// Phones-only rooms: how long every phone shows a clue's correct response once the clue closes
const REVEAL_MS = 6000;

// Host settings that are plain on/off switches. A room can be created with the first two; the host changes any of them later.
const CREATE_SETTINGS = ['phonesOnly', 'playerPicks'];
const SWITCH_SETTINGS = ['locked', 'showScoresOnBoard', 'showControl', ...CREATE_SETTINGS];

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

// Default game state factory. `settings` are the host's choices when creating the room (see CREATE_SETTINGS).
function createDefaultGameState(gameId, settings) {
  const game = {
    gameId,
    locked: false,
    hostAwayUntil: null,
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
    phonesOnly: false,        // Host setting: no shared board. Phones show the board, the clue and the results
    playerPicks: false,       // Host setting (phones-only rooms): the player in control picks the next clue on their phone
    controlPlayerId: null,    // Last player to answer correctly (picks the next clue)
    missedPlayerIds: [],      // Players who answered the current clue incorrectly; one attempt per clue, so they stay out until the next clue
    lastReveal: null,         // Phones-only rooms: { clueId, answer, until, playerId, correct, amount } for a few seconds after a clue closes
    armTimestamp: null,   // Server time when buzzers were last armed
    pendingWinner: null,  // { playerId, effectiveBuzzTime } during arbitration window
    loadedGame: null,     // { id, title, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } as category counts } for a library game
  };
  applySettings(game, settings, CREATE_SETTINGS);
  return game;
}

function applySettings(game, settings, keys) {
  for (const key of keys) {
    if (typeof settings?.[key] === 'boolean') game[key] = settings[key];
  }
}

function findClue(game, clueId) {
  for (const category of game.categories) {
    const clue = category.clues.find(c => c.id === clueId);
    if (clue) return { clue, category };
  }
  return null;
}

// Puts a clue on screen. A Daily Double goes to its wager step first. Shared by the host's open and the pick from a player's phone.
function openClue(game, clueId) {
  const isDailyDouble = !!findClue(game, clueId)?.clue.isDailyDouble;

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
  game.lastReveal = null;

  game.players.forEach(p => {
    p.buzzerStatus = BuzzerStatus.LOCKED;
    p.lockedOutUntil = 0;
  });

  console.log(`Clue ${clueId} opened (Daily Double: ${isDailyDouble})`);
}

// Who picks the first clue of a round, as on the show: a random player in Jeopardy!, the lowest score in Double Jeopardy!
// (a tie goes to the player listed first, the leftmost podium). Final Jeopardy! has no pick. Nobody, when there are no players.
// Connection state does not matter, as for every other change of control: the host can open any clue meanwhile.
function firstPicker(game, round, random) {
  const { players } = game;
  if (!players.length) return null;
  if (round === 'JEOPARDY') return players[random(players.length)].id;
  if (round === 'DOUBLE_JEOPARDY') return players.reduce((lowest, p) => (p.score < lowest.score ? p : lowest)).id;
  return null;
}

// A new game in the same room: board and buzzer settings belong to the host, so they carry over.
// With keepPlayers everyone stays connected with their score and answers cleared.
function freshGameFrom(previous, gameId, keepPlayers) {
  const newGame = createDefaultGameState(gameId);
  newGame.locked = previous.locked;
  newGame.showScoresOnBoard = previous.showScoresOnBoard;
  newGame.showControl = previous.showControl;
  newGame.phonesOnly = previous.phonesOnly;
  newGame.playerPicks = previous.playerPicks;
  newGame.earlyBuzzPenaltyDuration = previous.earlyBuzzPenaltyDuration;
  if (keepPlayers) {
    newGame.players = previous.players.map(p => ({
      id: p.id,
      name: p.name,
      boosts: p.boosts,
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

function armBuzzers(game) {
  game.buzzersOpen = true;
  game.armTimestamp = Date.now();
  game.activePlayerId = null;
  game.pendingWinner = null;
  for (const p of game.players) p.buzzerStatus = BuzzerStatus.LOCKED;
}

const lockoutMs = (game, player) => player.boosts?.lockoutMs ?? game.earlyBuzzPenaltyDuration;

// Re-evaluate on connection and boost changes as well as timer ticks. Never take back a live pad.
function refreshBuzzers(game) {
  for (const p of game.players) {
    if (p.lockedOutUntil && lockoutMs(game, p) === 0) p.lockedOutUntil = 0;
  }
  if (!game.buzzersOpen) {
    for (const p of game.players) delete p.buzzerOpensAt;
    return;
  }
  const now = Date.now();
  const missed = new Set(game.missedPlayerIds);
  const start = p => p.boosts?.headStartMs ?? 0;
  let largest = 0;
  for (const p of game.players) {
    // A lockout delays only that seat. It cannot advance anybody else's opening.
    if (p.isConnected && !missed.has(p.id)) largest = Math.max(largest, start(p));
  }
  let next = Infinity;
  for (const p of game.players) {
    if (missed.has(p.id)) {
      p.buzzerStatus = BuzzerStatus.LOSER;
      delete p.buzzerOpensAt;
      continue;
    }
    if (p.buzzerStatus === BuzzerStatus.ARMED && p.buzzerOpensAt != null && p.lockedOutUntil <= now) continue;
    p.buzzerOpensAt = Math.max(p.lockedOutUntil, game.armTimestamp + Math.max(0, largest - start(p)));
    p.buzzerStatus = now < p.buzzerOpensAt ? BuzzerStatus.LOCKED : BuzzerStatus.ARMED;
    if (p.buzzerOpensAt > now) next = Math.min(next, p.buzzerOpensAt);
  }
  if (next < Infinity) return next - now;
}

// Finalize the buzzer winner after the arbitration window has closed.
// By delaying the broadcast we avoid a "winner flip" when two buzzes arrive
// within milliseconds of each other.
function finalizeWinner(game, broadcast) {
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
  broadcast(game.gameId);
}

module.exports = function(io, options) {
  const { revealMs = REVEAL_MS, random = randomInt, ...roomOptions } = options || {};
  const { bind, getGame, broadcast } = createRooms(io, createDefaultGameState, roomOptions, refreshBuzzers);

  // Marks the open clue played. In a phones-only room every phone then shows its correct response for a few seconds.
  // `player` is who answered it: the player judged correct, or the Daily Double player either way. Nobody, when it was skipped.
  function finishClue(game, { player = null, correct = null, amount = 0 } = {}) {
    const found = findClue(game, game.activeClueId);
    if (!found) return;
    const { clue } = found;
    clue.isCompleted = true;
    game.lastReveal = null;
    if (!game.phonesOnly || typeof clue.answer !== 'string' || !clue.answer.trim()) return;

    const reveal = {
      clueId: clue.id,
      answer: clue.answer,
      until: Date.now() + revealMs,
      playerId: player?.id ?? null,
      correct: player ? correct : null,
      amount: player ? amount : 0
    };
    if (clue.isDailyDouble) reveal.dailyDouble = true;
    game.lastReveal = reveal;
    // The server ends it, so every phone drops the card together whatever its own clock says.
    setTimeout(() => {
      if (getGame(game.gameId) !== game || game.lastReveal !== reveal) return;
      game.lastReveal = null;
      broadcast(game.gameId);
    }, revealMs).unref();
  }

  io.on('connection', (socket) => {
    const { on, claim } = bind(socket);

    on('player:join', ({ gameId, playerName }) => {
      const game = getGame(gameId);
      const name = typeof playerName === 'string' && playerName.trim();
      if (!name || name.length > 40) return socket.emit('player:joinFailed', { reason: 'Enter a name up to 40 characters.' });
      if (game.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
        return socket.emit('player:joinFailed', { reason: `Player name "${name}" is already in use` });
      }
      const player = {
        id: uuidv4(), name, score: 0, lockedOutUntil: 0,
        buzzerStatus: game.buzzersOpen ? BuzzerStatus.ARMED : BuzzerStatus.IDLE,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
      };
      game.players.push(player);
      claim(player);
    });

    on('player:rejoinAs', ({ gameId, playerId }) => {
      const player = getGame(gameId).players.find(p => p.id === playerId && !p.isConnected);
      if (!player) return socket.emit('player:rejoinFailed', { reason: 'Player not available or already connected.' });
      claim(player);
    });
    
    // Clock synchronisation — client sends its local time, server echoes it back
    // alongside server time so the client can compute its clock offset.
    socket.on('sync:ping', data => {
      socket.emit('sync:pong', { clientTime: data?.clientTime, serverTime: Date.now(), seq: data?.seq });
    });

    // Player actions
    on('player:buzz', ({ gameId, playerId, buzzTimestamp }) => {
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
      const pressed = isClientTimestampValid ? buzzTimestamp : now;

      // A future client timestamp cannot open a pad. A delayed press gets clock-drift tolerance,
      // but never a race time before that player's own opening.
      if (!game.activeClueId || game.phase !== GamePhase.CLUE || game.round === 'FINAL_JEOPARDY') return;
      const opens = player.buzzerOpensAt;
      if (!game.buzzersOpen || opens == null || now < opens || pressed < opens - EARLY_BUZZ_TOLERANCE_MS) {
        const penaltyDuration = lockoutMs(game, player);
        if (penaltyDuration === 0) return;
        player.lockedOutUntil = now + penaltyDuration;
        socket.emit('player:earlyBuzz', { playerId, penaltyDuration });
        broadcast(gameId);
        return;
      }
      const effectiveBuzzTime = Math.max(opens, pressed);

      // 5. Valid buzz — collect within the arbitration window, then pick winner.
      //    This prevents "winner flip" when two players buzz within ~50 ms of
      //    each other: we delay the broadcast and keep the earliest timestamp.
      if (game.buzzersOpen) {
        if (game.pendingWinner === null) {
          // First buzz in this round — set as tentative winner and start timer
          game.pendingWinner = { playerId, effectiveBuzzTime };
          setTimeout(() => {
            if (getGame(gameId) === game) finalizeWinner(game, broadcast);
          }, BUZZ_ARBITRATION_WINDOW_MS);
          console.log(`Player ${player.name} buzzed first (arbitrating…)`);
        } else if (effectiveBuzzTime < game.pendingWinner.effectiveBuzzTime) {
          // Earlier timestamp arrived before the window closed — update winner
          game.pendingWinner = { playerId, effectiveBuzzTime };
          console.log(`Player ${player.name} takes the lead with earlier timestamp`);
        }
        // Later timestamps are silently ignored — the setTimeout will finalize
      }
    });
    
    on('player:submitWager', ({ gameId, playerId, amount }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player && Number.isSafeInteger(amount) && amount >= 0) {
        player.wager = amount;
        broadcast(gameId);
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
    on('player:submitDailyDoubleWager', ({ gameId, playerId, amount } = {}, ack) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      const reply = typeof ack === 'function' ? ack : () => {};
      const reject = (reason, max) => {
        const result = { ok: false, reason, min: DAILY_DOUBLE_MIN_WAGER, max };
        reply(result);
        socket.emit('player:dailyDoubleWagerRejected', { reason, min: result.min, max });
      };

      if (!player) return reject('Player not found.', null);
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
      broadcast(gameId);
    });

    on('player:submitFinalAnswer', ({ gameId, playerId, answer }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player && typeof answer === 'string') {
        player.finalAnswer = answer;
        broadcast(gameId);
      }
    });

    /**
     * Pick the next clue from a player's phone.
     *   emit('player:pickClue', { gameId, clueId }, ack?)
     * Accepted only in a phones-only room with "Let the player in control pick" on, while the board is showing, from the
     * connected device of the player in control, for a clue still on the board. Then it is exactly host:openClue.
     * ack({ ok: true }) or ack({ ok: false, reason }); a refusal is also emitted to the sender as 'game:denied'.
     */
    on('player:pickClue', ({ gameId, playerId, clueId }, reply) => {
      const game = getGame(gameId);
      const refuse = reason => {
        reply({ ok: false, reason });
        socket.emit('game:denied', { reason });
      };
      if (!game.phonesOnly || !game.playerPicks) return refuse('The host picks the clues in this game.');
      if (game.phase !== GamePhase.BOARD || game.round === 'FINAL_JEOPARDY') return refuse('You can only pick while the board is showing.');
      if (game.controlPlayerId !== playerId) return refuse('Only the player in control can pick a clue.');
      const found = findClue(game, clueId);
      if (!found || found.clue.isCompleted) return refuse('That clue is not on the board.');

      openClue(game, clueId);
      reply({ ok: true });
      broadcast(gameId);
    });
    
    // Host actions
    on('host:openClue', ({ gameId, clueId }) => {
      openClue(getGame(gameId), clueId);
      broadcast(gameId);
    });
    
    on('host:closeClue', ({ gameId }) => {
      const game = getGame(gameId);
      
      finishClue(game);
      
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

      broadcast(gameId);
    });

    on('host:armBuzzers', ({ gameId }) => {
      const game = getGame(gameId);
      if (game.activePlayerId) return;
      armBuzzers(game);
      
      console.log(`Buzzers armed for game ${gameId}`);
      broadcast(gameId);
    });
    
    on('host:handleJudgment', ({ gameId, correct }) => {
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
        const clue = findClue(game, game.activeClueId)?.clue;
        if (!clue) return;
        value = correct ? clue.value : incorrectCost(player, clue.value);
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
          finishClue(game, { player, correct: true, amount: value });
          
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
          armBuzzers(game);
        }
      }
      
      console.log(`Judgment for ${player.name}: ${correct ? 'Correct' : 'Wrong'} (${value})`);
      broadcast(gameId);
    });
    
    on('host:cancelBuzz', ({ gameId }) => {
      const game = getGame(gameId);
      armBuzzers(game);
      
      broadcast(gameId);
    });
    
    on('host:updateBoosts', ({ gameId, playerId, boosts }, reply) => {
      const player = getGame(gameId).players.find(p => p.id === playerId);
      if (!player || !updateBoosts(player, boosts)) {
        const reason = player ? 'Invalid boost settings.' : 'Player not found.';
        reply({ ok: false, reason });
        return socket.emit('game:denied', { reason });
      }
      reply({ ok: true });
      broadcast(gameId);
    });

    on('host:updateScore', ({ gameId, playerId, delta }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      if (player) {
        player.score += delta;
        broadcast(gameId);
      }
    });
    
    on('host:skipClue', ({ gameId }) => {
      const game = getGame(gameId);
      
      // Mark clue as completed
      finishClue(game);
      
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
      
      broadcast(gameId);
    });
    
    // Host: undo opening a clue nobody has answered yet. Nothing is marked as played.
    on('host:returnToBoard', ({ gameId }) => {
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

      broadcast(gameId);
    });

    // Host picks the Daily Double player (wager null), then shows the clue with the confirmed wager. A wager the
    // player submitted from their device belongs to that player only, so picking someone else discards it.
    on('host:setDailyDoubleConfig', ({ gameId, playerId, wager }) => {
      const game = getGame(gameId);
      if (playerId !== game.dailyDoublePlayerId) game.dailyDoubleSubmittedWager = null;
      game.dailyDoublePlayerId = playerId;
      game.dailyDoubleWager = wager;
      broadcast(gameId);
    });
    
    on('host:resolveDailyDouble', ({ gameId, correct }) => {
      const game = getGame(gameId);
      
      if (!game.dailyDoublePlayerId || game.dailyDoubleWager === null || game.dailyDoubleWager === undefined) {
        return;
      }
      
      const player = game.players.find(p => p.id === game.dailyDoublePlayerId);
      if (player) {
        player.score = correct ? player.score + game.dailyDoubleWager : player.score - game.dailyDoubleWager;
      }
      
      // Mark completed
      finishClue(game, { player, correct, amount: game.dailyDoubleWager });
      
      if (player) game.controlPlayerId = player.id; // The Daily Double player keeps control either way

      game.phase = GamePhase.BOARD;
      game.activeClueId = null;
      game.dailyDoublePlayerId = null;
      game.dailyDoubleWager = null;
      game.dailyDoubleSubmittedWager = null;
      
      broadcast(gameId);
    });
    
    on('host:startRound', ({ gameId, round, categories }, reply, room) => {
      const game = getGame(gameId);
      const stored = room.rounds;
      
      game.round = round;
      // Without categories, play this round from the loaded game (fresh copy, nothing played yet).
      // Explicit categories are a sample or custom round, which replaces any loaded game.
      if (Array.isArray(categories)) {
        if (!categories.every(c => Array.isArray(c?.clues) && c.clues.every(k => k?.id))) return;
        game.categories = categories;
        game.loadedGame = null;
        room.rounds = null;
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
      game.controlPlayerId = firstPicker(game, round, random);
      game.missedPlayerIds = [];
      game.lastReveal = null;
      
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
      broadcast(gameId);
    });
    
    on('host:setFinalRevealPhase', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.FINAL_REVEAL;
      game.activePlayerId = null;
      broadcast(gameId);
    });
    
    on('host:revealPlayerFinal', ({ gameId, playerId }) => {
      const game = getGame(gameId);
      game.activePlayerId = playerId;
      broadcast(gameId);
    });
    
    on('host:updateSettings', ({ gameId, settings }) => {
      const game = getGame(gameId);
      applySettings(game, settings, SWITCH_SETTINGS);
      if (!game.phonesOnly) game.lastReveal = null;
      if (Number.isInteger(settings?.earlyBuzzPenaltyDuration) && settings.earlyBuzzPenaltyDuration >= 0) {
        game.earlyBuzzPenaltyDuration = settings.earlyBuzzPenaltyDuration;
      }
      broadcast(gameId);
    });
    
    // Host: Remove a player from the game
    on('host:removePlayer', ({ gameId, playerId }, reply, room) => {
      const game = getGame(gameId);
      const playerIndex = game.players.findIndex(p => p.id === playerId);
      
      if (playerIndex !== -1) {
        const removedPlayer = game.players[playerIndex];
        game.players.splice(playerIndex, 1);
        room.playerKeys.delete(playerId);
        
        // If removed player was active, clear active player
        if (game.activePlayerId === playerId) {
          game.activePlayerId = null;
        }
        if (game.controlPlayerId === playerId) game.controlPlayerId = null;
        game.missedPlayerIds = game.missedPlayerIds.filter(id => id !== playerId);
        
        console.log(`Player ${removedPlayer.name} (${playerId}) removed from game ${gameId}`);
        broadcast(gameId);
      }
    });
    
    // Host: Rename a player
    on('host:renamePlayer', ({ gameId, playerId, newName }) => {
      const game = getGame(gameId);
      const player = game.players.find(p => p.id === playerId);
      
      if (!player || typeof newName !== 'string') {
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
      broadcast(gameId);
    });
    
    // Host: Add a new player manually
    on('host:addPlayer', ({ gameId, playerName }) => {
      const game = getGame(gameId);
      if (typeof playerName !== 'string' || !playerName.trim()) return socket.emit('host:addPlayerFailed', { reason: 'Enter a name.' });
      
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
      broadcast(gameId);
    });
    
    on('host:resetGame', ({ gameId, keepPlayers = false }, reply, room) => {
      room.game = freshGameFrom(room.game, gameId, keepPlayers);
      room.rounds = null;
      if (!keepPlayers) room.playerKeys.clear();
      console.log(`Game ${gameId} reset`);
      broadcast(gameId);
    });

    /**
     * Load a library game into the room.
     *   emit('host:loadGame', { gameId, game: { id, title }, rounds: { JEOPARDY, DOUBLE_JEOPARDY, FINAL_JEOPARDY } }, ack?)
     * Each round is a Category[]. It is a new game: every player stays with their score reset to $0, and the board
     * settings are kept. The server keeps all three rounds, so host:startRound without categories (and a host refresh)
     * uses them. Starts the first round that has categories, with its first picker in control (see firstPicker).
     * ack({ ok: true, players, round }) or ack({ ok: false, reason }).
     */
    on('host:loadGame', ({ gameId, game: meta = {}, rounds = {} } = {}, ack, room) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      const stored = {};
      ROUNDS.forEach(r => { stored[r] = Array.isArray(rounds?.[r]) ? cloneCategories(rounds[r]) : []; });
      if (!meta || !ROUNDS.every(r => stored[r].every(c => Array.isArray(c?.clues) && c.clues.every(k => k?.id)))) {
        return reply({ ok: false, reason: 'Invalid game data.' });
      }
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
      game.controlPlayerId = firstPicker(game, first, random);
      room.rounds = stored;
      room.game = game;

      console.log(`Loaded "${game.loadedGame.title}" into game ${gameId} with ${game.players.length} players`);
      reply({ ok: true, players: game.players.length, round: first });
      broadcast(gameId);
    });
    
    on('host:endRound', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.ROUND_END;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.lastReveal = null;
      console.log(`Round ended for game ${gameId}, showing scores`);
      broadcast(gameId);
    });
    
    // Back to board: reopen the current round from the round-end screen (for example after "End round early").
    // Clues already played stay played and control is unchanged.
    on('host:continueFromRoundEnd', ({ gameId }) => {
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
      broadcast(gameId);
    });

    on('host:endGame', ({ gameId }) => {
      const game = getGame(gameId);
      game.phase = GamePhase.GAME_OVER;
      game.activeClueId = null;
      game.buzzersOpen = false;
      game.activePlayerId = null;
      game.lastReveal = null;
      console.log(`Game ${gameId} ended, showing final scores`);
      broadcast(gameId);
    });
    
    // Debug: Get current game state
    on('debug:getGameState', ({ gameId }) => {
      const game = getGame(gameId);
      socket.emit('debug:gameState', game);
    });
  });
  
  return io;
};
