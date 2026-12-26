const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const test = require('node:test');
const { Server } = require('socket.io');
const { io: connect } = createRequire(require.resolve('../../client/src/package.json'))('socket.io-client');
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

test('only the selected player’s active socket can change a Daily Double wager', { timeout: 5000 }, async t => {
  const { client, gameId, host, io } = await setup(t);
  const selected = client();
  const other = client();
  await join(selected, gameId, 'player');
  await join(other, gameId, 'player');
  selected.emit('player:join', { playerName: 'Ana' });
  const [{ playerId, playerKey }] = await once(selected, 'player:joined');
  other.emit('player:join', { playerName: 'Ben' });
  await once(other, 'player:joined');

  host.emit('host:startRound', { gameId, round: 'JEOPARDY', categories: [{ clues: [{ id: 'dd', isDailyDouble: true }] }] });
  host.emit('host:openClue', { gameId, clueId: 'dd' });
  host.emit('host:setDailyDoubleConfig', { gameId, playerId, wager: null });
  const submit = (socket, amount) => socket.emitWithAck('player:submitDailyDoubleWager', { gameId, playerId, amount });
  assert.equal((await state(host)).dailyDoublePlayerId, playerId);
  assert.equal((await submit(selected, 400)).ok, true);
  assert.equal((await submit(other, 500)).ok, false);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, 400);

  const reconnected = client();
  await join(reconnected, gameId, 'player', { playerKey });
  assert.equal((await submit(selected, 600)).ok, false);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, 400);
  const oldConnection = once(io.sockets.sockets.get(selected.id), 'disconnect');
  selected.disconnect();
  await oldConnection;
  assert.equal((await submit(reconnected, 700)).ok, true);
  assert.equal((await state(host)).dailyDoubleSubmittedWager, 700);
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

test('a player cannot buzz as someone else or get a second attempt by refreshing', { timeout: 5000 }, async t => {
  const { client, host, gameId } = await setup(t);
  const ana = client(), ben = client();
  await join(ana, gameId, 'player');
  await join(ben, gameId, 'player');
  ana.emit('player:join', { playerName: 'Ana' });
  const [first] = await once(ana, 'player:joined');
  ben.emit('player:join', { playerName: 'Ben' });
  const [second] = await once(ben, 'player:joined');
  host.emit('host:startRound', { round: 'JEOPARDY', categories: [{ clues: [{ id: 'a', value: 200 }] }] });
  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  assert.equal((await state(host)).buzzersOpen, true);
  assert.equal((await ana.emitWithAck('player:buzz', { playerId: second.playerId })).ok, false);
  const winner = once(host, 'gameState:update');
  ana.emit('player:buzz', {});
  assert.equal((await winner)[0].activePlayerId, first.playerId);
  host.emit('host:handleJudgment', { correct: false });
  assert.deepEqual((await state(host)).missedPlayerIds, [first.playerId]);
  const refreshed = client();
  await join(refreshed, gameId, 'player', { playerKey: first.playerKey });
  refreshed.emit('player:buzz', {});
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal((await state(host)).activePlayerId, null);
  const next = once(host, 'gameState:update');
  ben.emit('player:buzz', {});
  assert.equal((await next)[0].activePlayerId, second.playerId);
});

test('only the last host starts the grace period, returning cancels it, and expiry notifies screens', { timeout: 5000 }, async t => {
  const { client, gameId, host, hostKey } = await setup(t, { interval: 10, grace: 150 });
  const board = client(), backup = client();
  await join(backup, gameId, 'host', { hostKey });
  await join(board, gameId, 'board');
  host.disconnect();
  assert.equal((await state(backup)).hostAwayUntil, null);
  const away = once(board, 'gameState:update');
  backup.disconnect();
  assert.ok((await away)[0].hostAwayUntil > Date.now());
  const returning = client();
  await join(returning, gameId, 'host', { hostKey });
  assert.equal((await state(returning)).hostAwayUntil, null);
  const closed = once(board, 'game:closed');
  returning.disconnect();
  assert.match((await closed)[0].reason, /reconnect/);
  assert.equal((await client().emitWithAck('game:join', { gameId, role: 'board' })).ok, false);
});

test('empty finished games expire early and even connected games reach max age', { timeout: 5000 }, async t => {
  const { client, gameId, host } = await setup(t, { interval: 10, idle: 50, maxAge: 500, limit: 1 });
  host.emit('host:endGame', {});
  assert.equal((await state(host)).phase, 'GAME_OVER');
  host.disconnect();
  await new Promise(resolve => setTimeout(resolve, 120));
  const next = client();
  const room = await next.emitWithAck('game:create');
  assert.equal(room.ok, true);
  assert.notEqual(room.gameId, gameId);
  assert.match((await once(next, 'game:closed'))[0].reason, /time limit/);
});
