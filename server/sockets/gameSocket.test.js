const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const test = require('node:test');
const { Server } = require('socket.io');
const { io: connect } = createRequire(require.resolve('../../client/src/package.json'))('socket.io-client');
const registerGame = require('./gameSocket');

test('only the selected player’s active socket can change a Daily Double wager', { timeout: 5000 }, async t => {
  const http = createServer();
  const io = registerGame(new Server(http));
  t.after(() => io.close());
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const gameId = 'wager-test';
  const client = () => connect(`http://127.0.0.1:${http.address().port}`, { reconnection: false });
  const selected = client();
  const other = client();
  selected.emit('game:join', { gameId, playerName: 'Ana' });
  const [{ playerId }] = await once(selected, 'player:joined');
  other.emit('game:join', { gameId, playerName: 'Ben' });
  await once(other, 'player:joined');

  const host = client();
  host.emit('host:startRound', { gameId, round: 'JEOPARDY', categories: [{ clues: [{ id: 'dd', isDailyDouble: true }] }] });
  host.emit('host:openClue', { gameId, clueId: 'dd' });
  host.emit('host:setDailyDoubleConfig', { gameId, playerId, wager: null });
  async function state() {
    host.emit('debug:getGameState', { gameId });
    return (await once(host, 'debug:gameState'))[0];
  }
  const submit = (socket, amount) => socket.emitWithAck('player:submitDailyDoubleWager', { gameId, playerId, amount });
  assert.equal((await state()).dailyDoublePlayerId, playerId);
  assert.equal((await submit(selected, 400)).ok, true);
  assert.equal((await submit(other, 500)).ok, false);
  assert.equal((await state()).dailyDoubleSubmittedWager, 400);

  const reconnected = client();
  reconnected.emit('player:reconnect', { gameId, playerId, playerName: 'Ana' });
  await once(reconnected, 'player:reconnected');
  assert.equal((await submit(selected, 600)).ok, false);
  assert.equal((await state()).dailyDoubleSubmittedWager, 400);
  const oldConnection = once(io.sockets.sockets.get(selected.id), 'disconnect');
  selected.disconnect();
  await oldConnection;
  assert.equal((await submit(reconnected, 700)).ok, true);
  assert.equal((await state()).dailyDoubleSubmittedWager, 700);
});
