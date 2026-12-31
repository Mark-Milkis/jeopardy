const { randomInt, randomUUID } = require('node:crypto');
const { responseHint, incorrectCost } = require('./boosts');

function setting(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
  return value;
}

// What a clue looks like to everyone but the host. Responses never leave the server. Text and media go out only while the
// clue is on screen, and a Daily Double's only once the host has shown it. The Daily Double flag is revealed when it is opened.
function publicClue(game, clue) {
  const { id, categoryId, value, isCompleted } = clue;
  const shown = { id, categoryId, value, isCompleted };
  if (id !== game.activeClueId) return shown;
  if (clue.isDailyDouble) shown.isDailyDouble = true;
  const waiting = clue.isDailyDouble && (game.dailyDoubleWager === null || game.dailyDoubleWager === undefined);
  if (!waiting) {
    shown.question = clue.question;
    if (clue.media) shown.media = clue.media;
  }
  return shown;
}

const entered = value => value !== undefined && value !== null;

// A player's Final Jeopardy! wager and response stay with the host and on that player's own device until the host's reveal
// puts that player on screen (or has judged them). Until then everyone else is told only that the player is locked in.
function finalShown(game, player) {
  return game.round === 'FINAL_JEOPARDY' && game.phase === 'FINAL_REVEAL' && (game.activePlayerId === player.id || !!player.isFinalAnswerJudged);
}

const holdsFinal = (game, player) => (entered(player.wager) || entered(player.finalAnswer)) && !finalShown(game, player);

function publicPlayer(game, { socketId, ...player }, viewerId) {
  const shown = { ...player };
  if (player.id !== viewerId && !finalShown(game, player)) {
    delete shown.wager;
    delete shown.finalAnswer;
  }
  if (entered(player.wager)) shown.finalWagerLocked = true;
  if (entered(player.finalAnswer)) shown.finalAnswerLocked = true;
  return shown;
}

// The state everyone but the host receives. `viewerId` is the player whose own device it goes to, so they keep their own Final entries.
function publicState(game, viewerId = null) {
  return {
    ...game,
    categories: game.categories.map(({ clues, ...category }) => ({
      ...category,
      clues: clues.map(clue => publicClue(game, clue))
    })),
    players: game.players.map(player => publicPlayer(game, player, viewerId))
  };
}

module.exports = function createRooms(io, createGame, {
  limit = setting('ROOM_LIMIT', 100),
  grace = setting('ROOM_HOST_GRACE_MS', 30 * 60_000),
  idle = setting('ROOM_FINISHED_IDLE_MS', 10 * 60_000),
  maxAge = setting('ROOM_MAX_AGE_MS', 12 * 3600_000),
  cooldown = setting('ROOM_CODE_COOLDOWN_MS', 3600_000),
  interval = setting('ROOM_SWEEP_MS', 60_000)
} = {}, refreshBuzzers) {
  const rooms = new Map();
  const retired = new Map();

  function broadcast(code) {
    const room = rooms.get(code);
    if (!room) return;
    const { game } = room;
    clearTimeout(room.buzzerTimer);
    const delay = refreshBuzzers(game);
    if (delay !== undefined) room.buzzerTimer = setTimeout(() => broadcast(code), delay).unref();

    const clue = game.activeClueId && game.categories.flatMap(c => c.clues).find(k => k.id === game.activeClueId);
    const judging = game.phase === 'CLUE' && game.round !== 'FINAL_JEOPARDY' && game.players.find(p => p.id === game.activePlayerId);
    io.to(`hosts:${code}`).emit('gameState:update', judging && clue
      ? { ...game, incorrectCost: incorrectCost(judging, clue.value) } : game);

    // Never put a hint on the game or a player. Only personalize the current device's copy.
    const shown = game.phase === 'CLUE' || (game.phase === 'DAILY_DOUBLE' && entered(game.dailyDoubleWager));
    const getsHint = p => shown && p.boosts?.hint && (!clue?.isDailyDouble || game.dailyDoublePlayerId === p.id);
    const holding = game.players.filter(p => p.socketId && (holdsFinal(game, p) || getsHint(p)));
    const shared = publicState(game);
    io.to(code).except([`hosts:${code}`, ...holding.map(p => p.socketId)]).emit('gameState:update', shared);
    const hint = holding.some(getsHint) && responseHint(clue?.answer);
    for (const p of holding) {
      const own = holdsFinal(game, p) ? publicState(game, p.id) : shared;
      io.to(p.socketId).emit('gameState:update', hint && getsHint(p) ? { ...own, responseHint: hint } : own);
    }
  }

  function expire(room, now) {
    const { game, created, emptySince } = room;
    const reason = now - created >= maxAge ? 'The game reached its time limit.'
      : game.hostAwayUntil && now >= game.hostAwayUntil ? 'The host did not reconnect in time.'
      : game.phase === 'GAME_OVER' && emptySince && now - emptySince >= idle ? 'The finished game was idle.'
      : null;
    if (!reason) return false;
    const code = game.gameId;
    clearTimeout(room.buzzerTimer);
    rooms.delete(code);
    retired.set(code, now + cooldown);
    io.to(code).emit('game:closed', { reason });
    io.in(code).disconnectSockets(true);
    return true;
  }

  function sweep() {
    const now = Date.now();
    for (const room of rooms.values()) expire(room, now);
    for (const [code, until] of retired) if (now >= until) retired.delete(code);
  }
  const timer = setInterval(sweep, interval);
  timer.unref();
  io.httpServer?.once('close', () => clearInterval(timer));

  function allocate() {
    sweep();
    if (rooms.size >= limit) return null;
    const start = randomInt(10000);
    for (let i = 0; i < 10000; i++) {
      const code = String((start + i) % 10000).padStart(4, '0');
      if (!rooms.has(code) && !retired.has(code)) return code;
    }
    return null;
  }

  function bind(socket) {
    let room;
    let role;
    let playerId;

    function attach(target, as) {
      room = target;
      role = as;
      const { game } = room;
      socket.join(game.gameId);
      room.emptySince = null;
      if (role === 'host') {
        socket.join(`hosts:${game.gameId}`);
        room.hosts.add(socket.id);
        game.hostAwayUntil = null;
      }
    }

    // emit('game:create', { settings }?, ack). The settings are optional, so a bare emit('game:create', ack) still works.
    socket.on('game:create', (...args) => {
      const reply = args.pop();
      if (typeof reply !== 'function') return;
      if (room) return reply({ ok: false, reason: 'Already in a game.' });
      const gameId = allocate();
      if (!gameId) return reply({ ok: false, reason: 'No rooms available. Please try again later.' });
      const hostKey = randomUUID();
      const target = {
        game: createGame(gameId, args[0]?.settings), created: Date.now(), hostKey, hosts: new Set(),
        playerKeys: new Map(), rounds: null
      };
      rooms.set(gameId, target);
      attach(target, 'host');
      reply({ ok: true, gameId, hostKey });
      broadcast(gameId);
    });

    socket.on('game:join', (data, reply) => {
      if (typeof reply !== 'function') return;
      if (room) return reply({ ok: false, reason: 'Already in a game.' });
      const { gameId, role: as, hostKey, playerKey } = data || {};
      const target = rooms.get(gameId);
      if (!target || expire(target, Date.now())) return reply({ ok: false, reason: 'Game not found.' });
      if (!['host', 'board', 'player'].includes(as)) return reply({ ok: false, reason: 'Choose a screen.' });
      if (as === 'host' && hostKey !== target.hostKey) {
        return reply({ ok: false, reason: 'Open the private host link on this device to control this game.' });
      }
      attach(target, as);
      if (role === 'player' && playerKey) {
        const player = room.game.players.find(p => room.playerKeys.get(p.id) === playerKey);
        if (player) {
          if (player.socketId) io.to(player.socketId).emit('player:replaced');
          playerId = player.id;
          player.isConnected = true;
          player.socketId = socket.id;
        }
      }
      reply({ ok: true, playerId });
      if (role === 'host' || playerId) broadcast(gameId);
      else socket.emit('gameState:update', publicState(room.game));
    });

    socket.on('disconnect', () => {
      if (!room || rooms.get(room.game.gameId) !== room) return;
      const { game } = room;
      const now = Date.now();
      if (!io.sockets.adapter.rooms.has(game.gameId)) room.emptySince = now;
      if (role === 'host' && room.hosts.delete(socket.id) && !room.hosts.size) {
        game.hostAwayUntil = now + grace;
        broadcast(game.gameId);
      }
      const player = game.players.find(p => p.id === playerId && p.socketId === socket.id);
      if (player) {
        player.isConnected = false;
        player.socketId = null;
        broadcast(game.gameId);
      }
    });

    // Only a verified connection can supply the room and acting player to gameplay handlers.
    function on(event, handler) {
      socket.on(event, (data, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        const reject = reason => {
          reply({ ok: false, reason });
          socket.emit('game:denied', { reason });
        };
        if (!room || rooms.get(room.game.gameId) !== room || expire(room, Date.now())) return reject('Game not found.');
        const { game } = room;
        const gameId = game.gameId;
        if (data?.gameId !== undefined && data.gameId !== gameId) return reject('Wrong game.');
        const payload = { ...data, gameId };
        if (event.startsWith('player:')) {
          if (role !== 'player') return reject('Join as a player first.');
          const current = game.players.find(p => p.id === playerId);
          if (event === 'player:join' || event === 'player:rejoinAs') {
            if (current) return reject('Already playing.');
            if (game.locked) return reject('The host has locked this game.');
          } else {
            if (!current || current.socketId !== socket.id || (data?.playerId !== undefined && data.playerId !== playerId)) {
              return reject('Use the connected player device.');
            }
            payload.playerId = playerId;
          }
        } else if (role !== 'host') {
          return reject('Host access required.');
        }
        handler(payload, reply, room);
      });
    }

    function claim(player) {
      playerId = player.id;
      const playerKey = randomUUID();
      room.playerKeys.set(playerId, playerKey);
      player.isConnected = true;
      player.socketId = socket.id;
      socket.emit('player:joined', { playerId, playerKey });
      broadcast(room.game.gameId);
    }
    return { on, claim };
  }

  return { bind, broadcast, getGame: code => rooms.get(code)?.game };
};
