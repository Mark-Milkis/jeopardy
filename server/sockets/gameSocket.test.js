const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const test = require('node:test');
const { Server } = require('socket.io');
const { io: connect } = require('socket.io-client');
const registerGame = require('./gameSocket');

async function setup(t, options) {
  const http = createServer();
  const io = registerGame(new Server(http), options);
  const clients = [];
  t.after(() => {
    clients.forEach(c => c.disconnect());
    return io.close();
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const client = () => {
    const socket = connect(`http://127.0.0.1:${http.address().port}`, { reconnection: false, transports: ['websocket'] });
    clients.push(socket);
    return socket;
  };
  const host = client();
  const result = await host.emitWithAck('game:create');
  assert.equal(result.ok, true);
  assert.match(result.gameId, /^\d{4}$/);
  return { io, client, host, ...result };
}

async function join(socket, gameId, role, credentials = {}) {
  const response = await socket.emitWithAck('game:join', { gameId, role, ...credentials });
  assert.equal(response.ok, true, response.reason);
  return response;
}

async function state(socket) {
  socket.emit('debug:getGameState', {});
  return (await once(socket, 'debug:gameState'))[0];
}

async function seat(socket, gameId, playerName) {
  await join(socket, gameId, 'player');
  socket.emit('player:join', { playerName });
  return (await once(socket, 'player:joined'))[0];
}

async function disconnect(io, client) {
  const closed = once(io.sockets.sockets.get(client.id), 'disconnect');
  client.disconnect();
  await closed;
}

test('only the selected player’s active socket can change a Daily Double wager', { timeout: 5000 }, async t => {
  const { client, gameId, host, io } = await setup(t);
  const selected = client();
  const other = client();
  const { playerId, playerKey } = await seat(selected, gameId, 'Ana');
  const ben = await seat(other, gameId, 'Ben');

  host.emit('host:startRound', { gameId, round: 'JEOPARDY', categories: [{ clues: [{ id: 'dd', isDailyDouble: true }] }] });
  host.emit('host:openClue', { gameId, clueId: 'dd' });
  host.emit('host:setDailyDoubleConfig', { gameId, playerId, wager: null });
  const submit = (socket, amount) => socket.emitWithAck('player:submitDailyDoubleWager', { gameId, playerId, amount });
  assert.equal((await state(host)).dailyDoublePlayerId, playerId);
  assert.equal((await submit(selected, 400)).ok, true);
  assert.equal((await submit(other, 500)).ok, false);
  assert.equal((await other.emitWithAck('player:submitDailyDoubleWager', { amount: 500 })).ok, false);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, 400);
  host.emit('host:setDailyDoubleConfig', { playerId: ben.playerId, wager: null });
  assert.equal((await state(host)).dailyDoubleSubmittedWager, null);
  host.emit('host:setDailyDoubleConfig', { playerId, wager: null });
  assert.equal((await state(host)).dailyDoublePlayerId, playerId);

  const reconnected = client();
  await join(reconnected, gameId, 'player', { playerKey });
  assert.equal((await submit(selected, 600)).ok, false);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, null);
  await disconnect(io, selected);
  assert.equal((await submit(reconnected, 700)).ok, true);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, 700);
});

test('Daily Double limits, confirmation, scoring and cancellation follow the current round', { timeout: 5000 }, async t => {
  const { client, gameId, host } = await setup(t);
  const player = client();
  const { playerId } = await seat(player, gameId, 'Ana');
  const categories = [{ clues: [{ id: 'dd', isDailyDouble: true }] }];
  const submit = amount => player.emitWithAck('player:submitDailyDoubleWager', { amount });
  const rejected = once(player, 'player:dailyDoubleWagerRejected');
  assert.equal((await submit(5)).ok, false);
  assert.equal((await rejected)[0].min, 5);
  for (const [round, max] of [['JEOPARDY', 1000], ['DOUBLE_JEOPARDY', 2000]]) {
    host.emit('host:startRound', { round, categories });
    host.emit('host:openClue', { clueId: 'dd' });
    assert.equal((await state(host)).phase, 'DAILY_DOUBLE');
    assert.equal((await submit(5)).ok, false);
    host.emit('host:setDailyDoubleConfig', { playerId, wager: null });
    assert.equal((await state(host)).dailyDoublePlayerId, playerId);
    for (const amount of [4, 5.5, '500', null, max + 1]) {
      const result = await submit(amount);
      assert.equal(result.ok, false);
      assert.equal(result.max, max);
    }
    assert.equal((await submit(5)).ok, true);
    assert.equal((await submit(max)).ok, true);
    const pending = await state(host);
    assert.equal(pending.dailyDoubleSubmittedWager, max);
    assert.equal(pending.dailyDoubleWager, null);
    if (round === 'JEOPARDY') {
      host.emit('host:setDailyDoubleConfig', { playerId, wager: max });
      assert.equal((await state(host)).dailyDoubleWager, max);
      assert.equal((await submit(100)).ok, false);
      host.emit('host:resolveDailyDouble', { correct: true });
    } else {
      host.emit('host:returnToBoard', {});
    }
    const board = await state(host);
    assert.equal(board.phase, 'BOARD');
    assert.equal(board.players[0].score, 1000);
    assert.equal(board.dailyDoubleSubmittedWager, null);
  }
});

test('host:loadGame resets scores, retains seats and settings, and stores fresh rounds across host refresh', { timeout: 5000 }, async t => {
  const { client, gameId, host, hostKey } = await setup(t);
  const { playerId } = await seat(client(), gameId, 'Maya');
  await seat(client(), gameId, 'Theo');
  host.emit('host:updateScore', { playerId, delta: 200 });
  host.emit('host:updateSettings', { settings: { showScoresOnBoard: true } });
  assert.equal((await state(host)).players[0].score, 200);

  const categories = title => [{ title, clues: [{ id: title, isCompleted: false }] }];
  const rounds = { JEOPARDY: categories('First'), DOUBLE_JEOPARDY: categories('Second'), FINAL_JEOPARDY: categories('Last') };
  const loaded = await host.emitWithAck('host:loadGame', { game: { title: 'Library' }, rounds });
  assert.deepEqual(loaded, { ok: true, players: 2, round: 'JEOPARDY' });
  host.disconnect();
  const returning = client();
  await join(returning, gameId, 'host', { hostKey });
  const game = await state(returning);
  assert.equal(game.loadedGame.title, 'Library');
  assert.equal(game.showScoresOnBoard, true);
  assert.equal(game.players[0].id, playerId);
  assert.deepEqual(game.players.map(p => [p.name, p.score, p.isConnected]), [['Maya', 0, true], ['Theo', 0, true]]);
  assert.deepEqual(game.categories, rounds.JEOPARDY);
  assert.equal(JSON.stringify(game).includes('Second'), false);

  returning.emit('host:startRound', { round: 'DOUBLE_JEOPARDY' });
  returning.emit('host:openClue', { clueId: 'Second' });
  returning.emit('host:skipClue', {});
  assert.equal((await state(returning)).categories[0].clues[0].isCompleted, true);
  for (const round of ['DOUBLE_JEOPARDY', 'FINAL_JEOPARDY']) {
    returning.emit('host:startRound', { round });
    assert.deepEqual((await state(returning)).categories, rounds[round]);
  }
  returning.emit('host:startRound', { round: 'JEOPARDY', categories: categories('Sample') });
  assert.equal((await state(returning)).loadedGame, null);
  returning.emit('host:startRound', { round: 'DOUBLE_JEOPARDY' });
  assert.deepEqual((await state(returning)).categories, []);

  const partial = await returning.emitWithAck('host:loadGame', { rounds: { DOUBLE_JEOPARDY: rounds.DOUBLE_JEOPARDY } });
  assert.equal(partial.round, 'DOUBLE_JEOPARDY');
  assert.equal((await returning.emitWithAck('host:loadGame', { rounds: {} })).ok, false);
  assert.deepEqual((await state(returning)).categories, rounds.DOUBLE_JEOPARDY);
  returning.emit('host:resetGame', { keepPlayers: true });
  const reset = await state(returning);
  assert.equal(reset.loadedGame, null);
  assert.deepEqual(reset.categories, []);
  assert.equal(reset.players.length, 2);
});

test('room isolation, credentials, answer filtering, locks and refresh across rounds', { timeout: 5000 }, async t => {
  const { client, gameId, host, hostKey } = await setup(t, { limit: 2 });
  const second = client();
  const other = await second.emitWithAck('game:create');
  assert.notEqual(other.gameId, gameId);
  assert.equal((await client().emitWithAck('game:create')).ok, false);
  assert.equal((await client().emitWithAck('game:join', { gameId: 'default', role: 'board' })).reason, 'Game not found.');
  assert.equal((await client().emitWithAck('game:join', { gameId, role: 'host', hostKey: other.hostKey })).ok, false);
  const board = client(), player = client();
  await join(board, gameId, 'board');
  await join(player, gameId, 'player');
  for (const socket of [second, board, player, client()]) {
    assert.equal((await socket.emitWithAck('host:endGame', { gameId })).ok, false);
    assert.equal((await socket.emitWithAck('debug:getGameState', { gameId })).ok, false);
  }
  assert.equal((await state(host)).phase, 'BOARD');
  player.emit('player:join', { playerName: 'Ana' });
  const [{ playerKey, playerId }] = await once(player, 'player:joined');
  host.emit('host:updateSettings', { settings: { locked: true } });
  assert.equal((await state(host)).locked, true);
  const updates = [player, board].map(socket => new Promise(resolve => {
    function loaded(game) {
      if (!game.loadedGame) return;
      socket.off('gameState:update', loaded);
      resolve(game);
    }
    socket.on('gameState:update', loaded);
  }));
  const round = [{ clues: [{ id: 'a', answer: 'Private response' }] }];
  assert.equal((await host.emitWithAck('host:loadGame', { rounds: { JEOPARDY: round, DOUBLE_JEOPARDY: round } })).ok, true);
  for (const game of await Promise.all(updates)) {
    assert.equal(game.gameId, gameId);
    assert.equal(game.players.length, 1);
    assert.equal('answer' in game.categories[0].clues[0], false);
    assert.equal(JSON.stringify(game).includes(playerKey), false);
    assert.equal(JSON.stringify(game).includes(hostKey), false);
  }
  const late = client();
  const initial = once(late, 'gameState:update');
  await join(late, gameId, 'player', { playerId });
  assert.equal('answer' in (await initial)[0].categories[0].clues[0], false);
  assert.equal((await late.emitWithAck('player:join', { playerName: 'Ben' })).ok, false);
  assert.equal((await join(client(), gameId, 'player', { playerKey })).playerId, playerId);
  host.disconnect();
  const refreshed = client();
  await join(refreshed, gameId, 'host', { hostKey });
  refreshed.emit('host:startRound', { round: 'DOUBLE_JEOPARDY' });
  refreshed.emit('host:endRound', {});
  refreshed.emit('host:continueFromRoundEnd', {});
  const game = await state(refreshed);
  assert.equal(game.phase, 'BOARD');
  assert.equal(game.round, 'DOUBLE_JEOPARDY');
  assert.equal(game.categories[0].clues[0].answer, 'Private response');
  assert.equal(game.locked, true);
  assert.equal(game.players[0].id, playerId);
  assert.deepEqual((await state(second)).players, []);
  assert.deepEqual((await state(second)).categories, []);
  refreshed.emit('host:updateSettings', { settings: { locked: false } });
  await state(refreshed);
  late.emit('player:join', { playerName: 'Ben' });
  await once(late, 'player:joined');
  assert.equal((await state(refreshed)).players.length, 2);
});

test('one attempt per clue survives refresh, multiple misses, cancel and rearming', { timeout: 5000 }, async t => {
  const { client, host, gameId } = await setup(t);
  const ana = client(), ben = client(), may = client();
  const first = await seat(ana, gameId, 'Ana');
  const second = await seat(ben, gameId, 'Ben');
  const third = await seat(may, gameId, 'May');
  async function win(socket, player) {
    const update = once(host, 'gameState:update');
    socket.emit('player:buzz', {});
    assert.equal((await update)[0].activePlayerId, player.playerId);
  }
  async function ignored(socket) {
    socket.emit('player:buzz', {});
    // The pong confirms the previous packet was processed, even before arbitration finishes.
    socket.emit('sync:ping', {});
    await once(socket, 'sync:pong');
    const game = await state(host);
    assert.equal(game.pendingWinner, null);
    assert.equal(game.activePlayerId, null);
  }
  host.emit('host:startRound', { round: 'JEOPARDY', categories: [{ clues: [{ id: 'a', value: 200 }, { id: 'b', value: 400 }] }] });
  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  assert.equal((await state(host)).buzzersOpen, true);
  assert.equal((await ana.emitWithAck('player:buzz', { playerId: second.playerId })).ok, false);
  await win(ana, first);
  host.emit('host:handleJudgment', { correct: false });
  assert.deepEqual((await state(host)).missedPlayerIds, [first.playerId]);
  const refreshed = client();
  await join(refreshed, gameId, 'player', { playerKey: first.playerKey });
  await ignored(refreshed);
  await win(ben, second);
  host.emit('host:handleJudgment', { correct: false });
  const statuses = async () => (await state(host)).players.map(p => p.buzzerStatus);
  assert.deepEqual(await statuses(), ['LOSER', 'LOSER', 'ARMED']);
  await ignored(refreshed);
  await win(may, third);
  host.emit('host:cancelBuzz', {});
  assert.deepEqual(await statuses(), ['LOSER', 'LOSER', 'ARMED']);
  host.emit('host:armBuzzers', {});
  assert.deepEqual(await statuses(), ['LOSER', 'LOSER', 'ARMED']);
  await ignored(ben);
  await win(may, third);
  host.emit('host:handleJudgment', { correct: true });
  assert.deepEqual((await state(host)).missedPlayerIds, []);
  host.emit('host:openClue', { clueId: 'b' });
  host.emit('host:armBuzzers', {});
  assert.deepEqual(await statuses(), ['ARMED', 'ARMED', 'ARMED']);
  await win(refreshed, first);
  host.emit('host:handleJudgment', { correct: false });
  host.emit('host:removePlayer', { playerId: first.playerId });
  assert.deepEqual((await state(host)).missedPlayerIds, []);
  await win(ben, second);
  host.emit('host:handleJudgment', { correct: false });
  host.emit('host:skipClue', {});
  assert.deepEqual((await state(host)).missedPlayerIds, []);
});

test('only the last host starts the grace period, returning cancels it, and expiry notifies screens', { timeout: 5000 }, async t => {
  const { client, gameId, host, hostKey, io } = await setup(t, { interval: 10, grace: 200 });
  const board = client(), backup = client();
  await join(backup, gameId, 'host', { hostKey });
  await join(board, gameId, 'board');
  await disconnect(io, host);
  assert.equal((await state(backup)).hostAwayUntil, null);
  const away = once(board, 'gameState:update');
  backup.disconnect();
  assert.ok((await away)[0].hostAwayUntil > Date.now());
  const returning = client();
  await join(returning, gameId, 'host', { hostKey });
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.equal((await state(returning)).hostAwayUntil, null);
  const closed = once(board, 'game:closed');
  const leftAt = Date.now();
  await disconnect(io, returning);
  assert.match((await closed)[0].reason, /reconnect/);
  assert.ok(Date.now() - leftAt >= 200);
  assert.equal((await client().emitWithAck('game:join', { gameId, role: 'board' })).ok, false);
});

test('empty finished games expire early and even connected games reach max age', { timeout: 5000 }, async t => {
  const { client, gameId, host, io } = await setup(t, { interval: 10, idle: 50, maxAge: 500, limit: 1 });
  host.emit('host:endGame', {});
  assert.equal((await state(host)).phase, 'GAME_OVER');
  await disconnect(io, host);
  await new Promise(resolve => setTimeout(resolve, 120));
  const next = client();
  const room = await next.emitWithAck('game:create');
  assert.equal(room.ok, true);
  assert.notEqual(room.gameId, gameId);
  assert.match((await once(next, 'game:closed'))[0].reason, /time limit/);
});
