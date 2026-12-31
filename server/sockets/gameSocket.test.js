const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const test = require('node:test');
const { Server } = require('socket.io');
const { io: connect } = require('socket.io-client');
const registerGame = require('./gameSocket');
const { responseHint } = require('./boosts');

async function setup(t, options, settings) {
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
  const result = await (settings ? host.emitWithAck('game:create', { settings }) : host.emitWithAck('game:create'));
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

// The latest state a board or phone was sent. The host's own round trip comes first, so every earlier host command has been processed.
function watch(socket) {
  let latest = null;
  socket.on('gameState:update', game => { latest = game; });
  return async host => {
    await state(host);
    socket.emit('sync:ping', {});
    await once(socket, 'sync:pong');
    return latest;
  };
}

function nextState(socket, accept) {
  return new Promise(resolve => {
    function check(game) {
      if (!accept(game)) return;
      socket.off('gameState:update', check);
      resolve(game);
    }
    socket.on('gameState:update', check);
  });
}

const clue = (id, extra = {}) => ({ id, categoryId: 'c1', value: 200, question: `Question ${id}`, answer: `Answer ${id}`, isDailyDouble: false, isCompleted: false, ...extra });
const sampleBoard = () => [{ id: 'c1', title: 'History', comment: 'A note', clues: [
  clue('a', { media: ['/media/a.jpg'] }),
  clue('b', { isDailyDouble: true, media: ['/media/b.mp3'] }),
  clue('c'),
  clue('d')
] }];
const allClues = game => game.categories.flatMap(category => category.clues);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Buzzers must be armed. Resolves once arbitration picked this player.
async function winBuzz(host, socket, playerId) {
  const won = nextState(host, game => game.activePlayerId === playerId);
  socket.emit('player:buzz', {});
  await won;
}

test('response hints keep only one initial and word lengths from the primary response', () => {
  assert.equal(responseHint('Who is (Abraham) Lincoln?'), 'L _ _ _ _ _ _');
  assert.equal(responseHint('What is the <i>Red Sea</i> (or Arabian Gulf)?'), 'R _ _   _ _ _');
  assert.equal(responseHint('an Éclair (or eclair)'), 'É _ _ _ _ _');
  assert.equal(responseHint('AC/DC'), 'A _ _ _');
  assert.equal(responseHint('Truth or Consequences'), 'T _ _ _ _   _ _   _ _ _ _ _ _ _ _ _ _ _ _');
  assert.equal(responseHint("Jerry's"), 'J _ _ _ _ _');
  assert.equal(responseHint('What’s Jerry’s name?'), 'J _ _ _ _ _   _ _ _ _');
  assert.equal(responseHint('X'), '_');
  assert.equal(responseHint(''), undefined);
  assert.equal(responseHint('(optional)'), undefined);
});

test('only the host edits boosts; hints follow the current device, clue and wager, never the room', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const kid = client(), other = client(), board = client();
  const kidView = watch(kid), otherView = watch(other), boardView = watch(board);
  const { playerId, playerKey } = await seat(kid, gameId, 'Sam');
  await seat(other, gameId, 'Alex');
  await join(board, gameId, 'board');
  const boosts = { hint: true, wrongAnswer: 'free' };
  assert.equal((await kid.emitWithAck('host:updateBoosts', { playerId, boosts })).ok, false);
  assert.equal((await host.emitWithAck('host:updateBoosts', { playerId, boosts: { hint: true, headStartMs: 999 } })).ok, false);
  assert.equal((await state(host)).players[0].boosts, undefined);
  host.emit('host:updateBoosts', { playerId, boosts });
  host.emit('host:resetGame', { keepPlayers: true });
  host.emit('host:loadGame', { rounds: { JEOPARDY: sampleBoard(), FINAL_JEOPARDY: sampleBoard() } });
  assert.deepEqual((await state(host)).players[0].boosts, boosts);
  assert.equal((await kidView(host)).responseHint, undefined);
  host.emit('host:openClue', { clueId: 'a' });
  assert.equal((await kidView(host)).responseHint, 'A _ _ _ _ _   _');
  for (const g of [await state(host), await boardView(host), await otherView(host)]) {
    assert.equal(g.responseHint, undefined);
    assert.equal(JSON.stringify(g).includes('A _ _ _ _ _'), false);
  }
  const replacement = client(), view = watch(replacement);
  await join(replacement, gameId, 'player', { playerKey });
  assert.equal((await view(host)).responseHint, 'A _ _ _ _ _   _');
  assert.equal((await kidView(host)).responseHint, undefined);
  host.emit('host:openClue', { clueId: 'b' });
  host.emit('host:setDailyDoubleConfig', { playerId, wager: null });
  assert.equal((await view(host)).responseHint, undefined);
  host.emit('host:setDailyDoubleConfig', { playerId, wager: 100 });
  assert.equal((await view(host)).responseHint, 'A _ _ _ _ _   _');
  host.emit('host:resolveDailyDouble', { correct: false });
  assert.equal((await view(host)).responseHint, undefined);
  assert.equal((await state(host)).players[0].score, -100);
  host.emit('host:startRound', { round: 'FINAL_JEOPARDY' });
  const wagered = nextState(host, g => g.players[0].wager === 50);
  replacement.emit('player:submitWager', { amount: 50 });
  await wagered;
  host.emit('host:openClue', { clueId: 'a' });
  const final = await view(host);
  assert.equal(final.players[0].wager, 50);
  assert.equal(final.responseHint, 'A _ _ _ _ _   _');
  assert.equal((await otherView(host)).players[0].wager, undefined);
  assert.equal((await boardView(host)).responseHint, undefined);
  host.emit('host:setFinalRevealPhase', {});
  assert.equal((await view(host)).responseHint, undefined);
  host.emit('host:revealPlayerFinal', { playerId });
  host.emit('host:handleJudgment', { correct: false });
  assert.equal((await state(host)).players[0].score, -150);
});

test('head starts stagger openings, enforce WAIT and reopen only for remaining connected players', { timeout: 5000 }, async t => {
  const { host, client, gameId, io } = await setup(t);
  const first = client(), second = client(), third = client();
  const a = await seat(first, gameId, 'A');
  const b = await seat(second, gameId, 'B');
  await seat(third, gameId, 'C');
  host.emit('host:updateBoosts', { playerId: a.playerId, boosts: { headStartMs: 2000 } });
  host.emit('host:updateBoosts', { playerId: b.playerId, boosts: { headStartMs: 500, lockoutMs: 500 } });
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  const game = await state(host);
  assert.deepEqual(game.players.map(p => p.buzzerOpensAt - game.armTimestamp), [0, 1500, 2000]);
  assert.deepEqual(game.players.map(p => p.buzzerStatus), ['ARMED', 'LOCKED', 'LOCKED']);
  second.emit('player:buzz', { buzzTimestamp: Date.now() + 400 });
  assert.equal((await once(second, 'player:earlyBuzz'))[0].penaltyDuration, 500);
  await winBuzz(host, first, a.playerId);
  host.emit('host:handleJudgment', { correct: false });
  assert.deepEqual((await state(host)).players.map(p => p.buzzerStatus), ['LOSER', 'LOCKED', 'LOCKED']);
  await nextState(host, g => g.players[1].buzzerStatus === 'ARMED');
  assert.deepEqual((await state(host)).players.map(p => p.buzzerStatus), ['LOSER', 'ARMED', 'LOCKED']);
  await disconnect(io, second);
  assert.equal((await state(host)).players[2].buzzerStatus, 'ARMED');
  host.emit('host:armBuzzers', {});
  assert.equal((await state(host)).players[2].buzzerStatus, 'ARMED');
});

test('a lockout just before arming costs the player only the remaining penalty, not the head start', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const kid = client(), adult = client();
  const { playerId } = await seat(kid, gameId, 'Sam');
  await seat(adult, gameId, 'Alex');
  host.emit('host:updateBoosts', { playerId, boosts: { headStartMs: 2000, lockoutMs: 500 } });
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  host.emit('host:openClue', { clueId: 'a' });
  await state(host);
  kid.emit('player:buzz', {});
  await once(kid, 'player:earlyBuzz');
  host.emit('host:armBuzzers', {});
  const armed = await state(host);
  assert.deepEqual(armed.players.map(p => p.buzzerStatus), ['LOCKED', 'LOCKED']);
  assert.equal(armed.players[0].buzzerOpensAt, armed.players[0].lockedOutUntil);
  assert.equal(armed.players[1].buzzerOpensAt, armed.armTimestamp + 2000);
  const live = await nextState(host, g => g.players[0].buzzerStatus === 'ARMED');
  assert.equal(live.players[1].buzzerStatus, 'LOCKED');
  await winBuzz(host, kid, playerId);
});

test('lockout choices override the room, restoring Standard follows the room again', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const phone = client();
  const { playerId } = await seat(phone, gameId, 'Sam');
  const choose = lockoutMs => host.emitWithAck('host:updateBoosts', { playerId, boosts: { lockoutMs } });
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  assert.equal((await choose(750)).ok, false);
  for (const [choice, duration] of [[null, 3000], [2000, 2000], [1000, 1000], [500, 500], [null, 1500]]) {
    host.emit('host:openClue', { clueId: 'a' });
    assert.equal((await choose(choice)).ok, true);
    phone.emit('player:buzz', {});
    assert.equal((await once(phone, 'player:earlyBuzz'))[0].penaltyDuration, duration);
    host.emit('host:updateSettings', { settings: { earlyBuzzPenaltyDuration: 1500 } });
  }
  assert.equal((await state(host)).players[0].boosts, undefined);
  await choose(0);
  assert.equal((await state(host)).players[0].lockedOutUntil, 0);
});

test('Off ignores early presses before arm and during a head start, without banking a buzz', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const early = client();
  const { playerId } = await seat(early, gameId, 'Alex');
  const leader = await seat(client(), gameId, 'Sam');
  host.emit('host:updateBoosts', { playerId, boosts: { lockoutMs: 0 } });
  host.emit('host:updateBoosts', { playerId: leader.playerId, boosts: { headStartMs: 500 } });
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  host.emit('host:openClue', { clueId: 'a' });
  await state(host);
  const penalties = [];
  early.on('player:earlyBuzz', data => penalties.push(data));
  async function pressEarly() {
    early.emit('player:buzz', {});
    early.emit('sync:ping', {});
    await once(early, 'sync:pong');
    const g = await state(host);
    assert.deepEqual(penalties, []);
    assert.equal(g.players[0].lockedOutUntil, 0);
    assert.equal(g.players[0].buzzerStatus, 'LOCKED');
    assert.equal(g.pendingWinner, null);
  }
  await pressEarly();
  host.emit('host:armBuzzers', {});
  await state(host);
  await pressEarly();
  const opened = await nextState(host, g => g.players[0].buzzerStatus === 'ARMED');
  assert.equal(opened.activePlayerId, null);
  await winBuzz(host, early, playerId);
});

test('a miss restarts the remaining head start and a short lockout cannot cut the wait short', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const first = client(), second = client(), third = client();
  const a = await seat(first, gameId, 'A');
  const b = await seat(second, gameId, 'B');
  const c = await seat(third, gameId, 'C');
  for (const p of [a, b]) host.emit('host:updateBoosts', { playerId: p.playerId, boosts: { headStartMs: 1000 } });
  host.emit('host:updateBoosts', { playerId: c.playerId, boosts: { lockoutMs: 500 } });
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  await state(host);
  await winBuzz(host, first, a.playerId);
  host.emit('host:handleJudgment', { correct: false });
  const reopened = await state(host);
  assert.deepEqual(reopened.players.map(p => p.buzzerStatus), ['LOSER', 'ARMED', 'LOCKED']);
  third.emit('player:buzz', {});
  await once(third, 'player:earlyBuzz');
  const live = await nextState(host, g => g.players[2].buzzerStatus === 'ARMED');
  assert.ok(Date.now() >= reopened.armTimestamp + 1000);
  assert.equal(live.players[2].buzzerOpensAt, reopened.armTimestamp + 1000);
  await winBuzz(host, third, c.playerId);
});

test('only ordinary misses cost half, nothing or the amount left above zero', { timeout: 5000 }, async t => {
  const { host, client, gameId } = await setup(t);
  const phone = client();
  const { playerId } = await seat(phone, gameId, 'Sam');
  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  for (const [wrongAnswer, correct, score] of [
    ['half', false, -100], ['floor', false, -100], ['free', true, 100], ['free', false, 100], ['floor', false, 0], ['full', false, -200]
  ]) {
    host.emit('host:openClue', { clueId: 'c' });
    host.emit('host:armBuzzers', {});
    await state(host);
    await winBuzz(host, phone, playerId);
    host.emit('host:updateBoosts', { playerId, boosts: { wrongAnswer } });
    host.emit('host:handleJudgment', { correct });
    assert.equal((await state(host)).players[0].score, score);
  }
  assert.equal((await state(host)).players[0].boosts, undefined);
});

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

const hidden = ['categoryId', 'id', 'isCompleted', 'value'];
const keys = clue => Object.keys(clue).sort();
const text = game => JSON.stringify(game);

for (const [label, settings] of [['a TV room', undefined], ['a phones-only room', { phonesOnly: true }]]) {
  test(`${label} sends boards and phones only the clue on screen`, { timeout: 5000 }, async t => {
    const { client, gameId, host } = await setup(t, undefined, settings);
    const board = client(), phone = client();
    await join(board, gameId, 'board');
    const ana = await seat(phone, gameId, 'Ana');
    const screens = [watch(board), watch(phone)];
    const everyone = () => Promise.all(screens.map(read => read(host)));
    const tv = !settings;

    host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
    for (const game of await everyone()) {
      assert.deepEqual(allClues(game).map(keys), [hidden, hidden, hidden, hidden]);
      assert.doesNotMatch(text(game), /Question|Answer [a-z]|isDailyDouble|\/media\//);
    }
    const all = allClues(await state(host));
    assert.deepEqual(all.map(c => c.question), ['Question a', 'Question b', 'Question c', 'Question d']);
    assert.deepEqual(all.map(c => c.answer), ['Answer a', 'Answer b', 'Answer c', 'Answer d']);
    assert.deepEqual(all.map(c => c.isDailyDouble), [false, true, false, false]);
    assert.deepEqual(all[1].media, ['/media/b.mp3']);

    host.emit('host:openClue', { clueId: 'a' });
    for (const game of await everyone()) {
      const [a, ...rest] = allClues(game);
      assert.equal(a.question, 'Question a');
      assert.deepEqual(a.media, ['/media/a.jpg']);
      assert.deepEqual(rest.map(keys), [hidden, hidden, hidden]);
      assert.doesNotMatch(text(game), /Answer [a-z]|isDailyDouble|Question [bcd]|b\.mp3/);
    }

    host.emit('host:skipClue', {});
    for (const game of await everyone()) {
      assert.deepEqual(allClues(game).map(keys), [hidden, hidden, hidden, hidden]);
      assert.equal(allClues(game)[0].isCompleted, true);
      assert.doesNotMatch(text(game), /Question|isDailyDouble|\/media\/|Answer [bcd]/);
      // A TV never gets a response. A phone gets the one just played, which is how the response reaches every phone.
      assert.equal(game.lastReveal?.answer, tv ? undefined : 'Answer a');
      if (tv) assert.doesNotMatch(text(game), /Answer [a-z]/);
    }

    host.emit('host:openClue', { clueId: 'b' });
    host.emit('host:setDailyDoubleConfig', { playerId: ana.playerId, wager: null });
    for (const game of await everyone()) {
      const [, dd] = allClues(game);
      assert.equal(game.phase, 'DAILY_DOUBLE');
      assert.deepEqual(keys(dd), ['categoryId', 'id', 'isCompleted', 'isDailyDouble', 'value']);
      assert.equal(dd.isDailyDouble, true);
      assert.doesNotMatch(text(game), /Question|\/media\/|Answer [a-z]/);
    }

    host.emit('host:setDailyDoubleConfig', { playerId: ana.playerId, wager: 400 });
    for (const game of await everyone()) {
      const [, dd] = allClues(game);
      assert.equal(dd.question, 'Question b');
      assert.deepEqual(dd.media, ['/media/b.mp3']);
      assert.doesNotMatch(text(game), /Answer [a-z]|Question [acd]/);
    }

    host.emit('host:resolveDailyDouble', { correct: true });
    for (const game of await everyone()) {
      assert.deepEqual(allClues(game).map(keys), [hidden, hidden, hidden, hidden]);
      assert.doesNotMatch(text(game), /Question|isDailyDouble|\/media\/|Answer [acd]/);
      if (tv) assert.doesNotMatch(text(game), /Answer [a-z]/);
    }
    assert.equal(allClues(await state(host))[1].answer, 'Answer b');

    // The Final's clue stays hidden until the host puts it on screen
    const final = [{ id: 'f', title: 'Final', clues: [clue('f', { value: 0 })] }];
    host.emit('host:startRound', { round: 'FINAL_JEOPARDY', categories: final });
    for (const game of await everyone()) {
      assert.deepEqual(keys(allClues(game)[0]), hidden);
      assert.equal(game.lastReveal ?? null, null);
    }
    host.emit('host:openClue', { clueId: 'f' });
    for (const game of await everyone()) {
      assert.equal(allClues(game)[0].question, 'Question f');
      assert.doesNotMatch(text(game), /Answer [a-z]/);
    }
  });
}

test('only the player in control can pick a clue, in a phones-only room with the option on', { timeout: 5000 }, async t => {
  const { client, gameId, host } = await setup(t, { random: () => 1 }, { phonesOnly: true, playerPicks: true });
  const ana = client(), ben = client(), board = client();
  const first = await seat(ana, gameId, 'Ana');
  await seat(ben, gameId, 'Ben');
  await join(board, gameId, 'board');
  const screen = watch(board);
  const pick = (socket, clueId, extra) => socket.emitWithAck('player:pickClue', { clueId, ...extra });
  async function refused(socket, clueId, reason, openClue = null, extra) {
    const denied = once(socket, 'game:denied');
    const result = await pick(socket, clueId, extra);
    assert.equal(result.ok, false);
    assert.match(result.reason, reason);
    assert.match((await denied)[0].reason, reason);
    assert.equal((await state(host)).activeClueId, openClue);
  }

  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  await refused(ana, 'c', /player in control/);

  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  await winBuzz(host, ana, first.playerId);
  host.emit('host:handleJudgment', { correct: true });
  assert.equal((await state(host)).controlPlayerId, first.playerId);

  await refused(ben, 'c', /player in control/);
  await refused(ben, 'c', /connected player device/, null, { playerId: first.playerId });
  assert.equal((await pick(board, 'c')).ok, false);
  await refused(ana, 'a', /not on the board/);
  await refused(ana, 'missing', /not on the board/);
  assert.equal((await screen(host)).activeClueId, null);

  assert.deepEqual(await pick(ana, 'c'), { ok: true });
  const opened = await state(host);
  assert.deepEqual([opened.phase, opened.activeClueId, opened.buzzersOpen], ['CLUE', 'c', false]);
  assert.deepEqual(opened.players.map(p => p.buzzerStatus), ['LOCKED', 'LOCKED']);
  const seen = await screen(host);
  assert.equal(seen.activeClueId, 'c');
  assert.equal(seen.categories[0].clues[2].question, 'Question c');
  await refused(ana, 'd', /board is showing/, 'c');
  host.emit('host:skipClue', {});

  assert.deepEqual(await pick(ana, 'b'), { ok: true });
  const wagering = await state(host);
  assert.deepEqual([wagering.phase, wagering.activeClueId, wagering.dailyDoublePlayerId], ['DAILY_DOUBLE', 'b', null]);
  host.emit('host:returnToBoard', {});

  const replaced = once(ana, 'player:replaced');
  const reconnected = client();
  await join(reconnected, gameId, 'player', { playerKey: first.playerKey });
  await replaced;
  await refused(ana, 'b', /connected player device/);
  assert.deepEqual(await pick(reconnected, 'b'), { ok: true });
  host.emit('host:returnToBoard', {});

  host.emit('host:openClue', { clueId: 'd' });
  assert.equal((await state(host)).activeClueId, 'd');
  host.emit('host:skipClue', {});

  host.emit('host:updateSettings', { settings: { playerPicks: false } });
  await refused(reconnected, 'b', /host picks/);
  host.emit('host:updateSettings', { settings: { playerPicks: true, phonesOnly: false } });
  await refused(reconnected, 'b', /host picks/);
  host.emit('host:updateSettings', { settings: { phonesOnly: true } });
  assert.deepEqual(await pick(reconnected, 'b'), { ok: true });
  host.emit('host:returnToBoard', {});

  host.emit('host:startRound', { round: 'FINAL_JEOPARDY', categories: [{ id: 'f', clues: [clue('f')] }] });
  await refused(reconnected, 'f', /./);
});

test('phones-only rooms reveal each correct response for a few seconds, and only for the clue just played', { timeout: 8000 }, async t => {
  const revealMs = 600;
  const { client, gameId, host } = await setup(t, { revealMs }, { phonesOnly: true });
  const phone = client();
  const ana = await seat(phone, gameId, 'Ana');
  const read = watch(phone);
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const categories = [{ id: 'c1', title: 'History', clues: ids.map((id, n) => clue(id, {
    value: 200 * (n + 1),
    isDailyDouble: id === 'd' || id === 'e',
    ...(id === 'g' ? { answer: '' } : {})
  })) }];
  const reveal = async () => (await read(host)).lastReveal;
  const ended = () => nextState(phone, game => game.lastReveal === null);
  host.emit('host:startRound', { round: 'JEOPARDY', categories });
  assert.equal(await reveal(), null);

  // A correct answer: the answer, who got it and what it was worth
  const before = Date.now();
  host.emit('host:openClue', { clueId: 'a' });
  host.emit('host:armBuzzers', {});
  await winBuzz(host, phone, ana.playerId);
  host.emit('host:handleJudgment', { correct: true });
  const { until, ...correct } = await reveal();
  assert.deepEqual(correct, { clueId: 'a', answer: 'Answer a', playerId: ana.playerId, correct: true, amount: 200 });
  assert.ok(until >= before + revealMs);
  const cleared = ended();
  const played = await cleared;
  assert.equal(allClues(played)[0].isCompleted, true);
  assert.equal(allClues(played).filter(c => c.isCompleted).length, 1);

  // Nobody answered: still shown. Opening the next clue ends it at once, and the old timer must not cut the new one short.
  host.emit('host:openClue', { clueId: 'b' });
  host.emit('host:skipClue', {});
  const { until: skippedUntil, ...skipped } = await reveal();
  assert.deepEqual(skipped, { clueId: 'b', answer: 'Answer b', playerId: null, correct: null, amount: 0 });
  await sleep(350);
  host.emit('host:openClue', { clueId: 'c' });
  assert.equal(await reveal(), null);
  host.emit('host:skipClue', {});
  assert.equal((await reveal()).clueId, 'c');
  await sleep(350);
  assert.ok(Date.now() > skippedUntil);
  assert.equal((await reveal()).clueId, 'c');
  await ended();

  // A Daily Double: wrong or right, the wagering player is named with the wager
  for (const [clueId, wager, right] of [['d', 300, false], ['e', 100, true]]) {
    host.emit('host:openClue', { clueId });
    host.emit('host:setDailyDoubleConfig', { playerId: ana.playerId, wager });
    host.emit('host:resolveDailyDouble', { correct: right });
    const { until: _until, ...result } = await reveal();
    assert.deepEqual(result, { clueId, answer: `Answer ${clueId}`, playerId: ana.playerId, correct: right, amount: wager, dailyDouble: true });
  }

  // Undoing an opened clue plays nothing, and a clue with no response has nothing to show
  host.emit('host:openClue', { clueId: 'f' });
  host.emit('host:returnToBoard', {});
  assert.equal(await reveal(), null);
  host.emit('host:openClue', { clueId: 'g' });
  host.emit('host:skipClue', {});
  assert.equal(await reveal(), null);

  // Switching to a TV room takes it away, and a TV room never shows one
  host.emit('host:openClue', { clueId: 'h' });
  host.emit('host:skipClue', {});
  assert.equal((await reveal()).clueId, 'h');
  host.emit('host:updateSettings', { settings: { phonesOnly: false } });
  assert.equal(await reveal(), null);
  host.emit('host:openClue', { clueId: 'i' });
  host.emit('host:skipClue', {});
  assert.equal(await reveal(), null);
  assert.doesNotMatch(text(await read(host)), /Answer [a-z]/);
});

test('the room mode is chosen when the game is created, ignores anything else, switches later and survives a new game', { timeout: 5000 }, async t => {
  const { client, gameId, host } = await setup(t, undefined, { phonesOnly: true, playerPicks: true, locked: true });
  const modes = async socket => {
    const game = await state(socket);
    return [game.phonesOnly, game.playerPicks, game.locked];
  };
  assert.deepEqual(await modes(host), [true, true, false]);

  const junk = client(), bare = client();
  assert.equal((await junk.emitWithAck('game:create', { settings: { phonesOnly: 'yes', playerPicks: 1 } })).ok, true);
  assert.deepEqual(await modes(junk), [false, false, false]);
  assert.equal((await bare.emitWithAck('game:create')).ok, true);
  assert.deepEqual(await modes(bare), [false, false, false]);

  const player = client();
  await seat(player, gameId, 'Ana');
  assert.equal((await player.emitWithAck('host:updateSettings', { settings: { phonesOnly: false } })).ok, false);
  host.emit('host:updateSettings', { settings: { phonesOnly: false, playerPicks: 'no', locked: 'yes' } });
  assert.deepEqual(await modes(host), [false, true, false]);
  host.emit('host:updateSettings', { settings: { phonesOnly: true, playerPicks: false } });
  assert.deepEqual(await modes(host), [true, false, false]);
  host.emit('host:updateSettings', { settings: { playerPicks: true } });

  assert.equal((await host.emitWithAck('host:loadGame', { rounds: { JEOPARDY: sampleBoard() } })).ok, true);
  assert.deepEqual(await modes(host), [true, true, false]);
  host.emit('host:resetGame', { keepPlayers: true });
  assert.deepEqual(await modes(host), [true, true, false]);
  assert.equal((await state(host)).players.length, 1);
});

for (const [label, settings] of [['a TV room', undefined], ['a phones-only room', { phonesOnly: true }]]) {
  test(`${label} keeps Final Jeopardy wagers and responses from boards and other phones until the reveal shows them`, { timeout: 8000 }, async t => {
    const { client, gameId, host } = await setup(t, undefined, settings);
    const board = client(), mayaPhone = client(), theoPhone = client();
    await join(board, gameId, 'board');
    const maya = await seat(mayaPhone, gameId, 'Maya');
    const theo = await seat(theoPhone, gameId, 'Theo');
    const screens = { board: watch(board), maya: watch(mayaPhone), theo: watch(theoPhone) };
    const MAYA = [731, 'maya-secret'], THEO = [357, 'theo-secret'];
    // What a screen is sent for one player: [wager, response, wager locked, response locked]
    const entry = (game, who) => {
      const p = game.players.find(x => x.id === who.playerId);
      return [p.wager, p.finalAnswer, p.finalWagerLocked, p.finalAnswerLocked];
    };
    const nothing = [undefined, undefined, undefined, undefined];
    const heldBack = json => assert.doesNotMatch(json, /secret|"wager"|"finalAnswer"/);

    const final = [{ id: 'fc', title: 'Final', clues: [clue('f', { value: 0 })] }];
    host.emit('host:startRound', { round: 'FINAL_JEOPARDY', categories: final });
    mayaPhone.emit('player:submitWager', { amount: MAYA[0] });

    // One wager is in. Everyone can see that it is locked, and only that player's phone, and the host, can see the amount.
    let [onBoard, onMaya, onTheo, onHost] = [await screens.board(host), await screens.maya(host), await screens.theo(host), await state(host)];
    assert.deepEqual([entry(onBoard, maya), entry(onBoard, theo)], [[undefined, undefined, true, undefined], nothing]);
    assert.deepEqual([entry(onTheo, maya), entry(onTheo, theo)], [[undefined, undefined, true, undefined], nothing]);
    assert.deepEqual(entry(onMaya, maya), [731, undefined, true, undefined]);
    assert.deepEqual(entry(onHost, maya), [731, undefined, undefined, undefined]);
    for (const game of [onBoard, onTheo]) heldBack(text(game));

    theoPhone.emit('player:submitWager', { amount: THEO[0] });
    host.emit('host:openClue', { clueId: 'f' });
    mayaPhone.emit('player:submitFinalAnswer', { answer: MAYA[1] });
    theoPhone.emit('player:submitFinalAnswer', { answer: THEO[1] });

    const locked = true;
    [onBoard, onMaya, onTheo, onHost] = [await screens.board(host), await screens.maya(host), await screens.theo(host), await state(host)];
    assert.equal(onBoard.phase, 'CLUE');
    assert.deepEqual([entry(onBoard, maya), entry(onBoard, theo)], [[undefined, undefined, locked, locked], [undefined, undefined, locked, locked]]);
    assert.deepEqual([entry(onMaya, maya), entry(onMaya, theo)], [[731, 'maya-secret', locked, locked], [undefined, undefined, locked, locked]]);
    assert.deepEqual([entry(onTheo, maya), entry(onTheo, theo)], [[undefined, undefined, locked, locked], [357, 'theo-secret', locked, locked]]);
    assert.deepEqual([onHost.players[0].wager, onHost.players[0].finalAnswer, onHost.players[1].wager, onHost.players[1].finalAnswer], [731, 'maya-secret', 357, 'theo-secret']);
    heldBack(text(onBoard));
    assert.doesNotMatch(text(onMaya), /theo-secret|"wager":357/);
    assert.doesNotMatch(text(onTheo), /maya-secret|"wager":731/);

    // A phone that reloads gets its own entries back, and still nobody else's
    const reloaded = client();
    screens.maya = watch(reloaded);
    await join(reloaded, gameId, 'player', { playerKey: maya.playerKey });
    onMaya = await screens.maya(host);
    assert.deepEqual([entry(onMaya, maya), entry(onMaya, theo)], [[731, 'maya-secret', locked, locked], [undefined, undefined, locked, locked]]);
    assert.doesNotMatch(text(onMaya), /theo-secret/);

    // The reveal starts with nobody on screen: nothing is released yet
    host.emit('host:setFinalRevealPhase', {});
    [onBoard, onMaya, onTheo] = [await screens.board(host), await screens.maya(host), await screens.theo(host)];
    assert.equal(onBoard.phase, 'FINAL_REVEAL');
    assert.equal(onBoard.activePlayerId, null);
    heldBack(text(onBoard));
    assert.deepEqual([entry(onMaya, maya), entry(onMaya, theo)], [[731, 'maya-secret', locked, locked], [undefined, undefined, locked, locked]]);
    assert.deepEqual(entry(onTheo, maya), [undefined, undefined, locked, locked]);

    // Maya comes on screen: hers is released to everyone, Theo's is not
    host.emit('host:revealPlayerFinal', { playerId: maya.playerId });
    [onBoard, onMaya, onTheo] = [await screens.board(host), await screens.maya(host), await screens.theo(host)];
    assert.deepEqual([entry(onBoard, maya), entry(onBoard, theo)], [[731, 'maya-secret', locked, locked], [undefined, undefined, locked, locked]]);
    assert.deepEqual(entry(onTheo, maya), [731, 'maya-secret', locked, locked]);
    assert.deepEqual(entry(onTheo, theo), [357, 'theo-secret', locked, locked]);
    assert.doesNotMatch(text(onBoard) + text(onMaya), /theo-secret/);

    // Judged, she stays released while Theo's is still held back
    host.emit('host:handleJudgment', { correct: true });
    onBoard = await screens.board(host);
    assert.deepEqual(entry(onBoard, maya), [731, 'maya-secret', locked, locked]);
    assert.equal(onBoard.players.find(p => p.id === maya.playerId).isFinalAnswerJudged, true);
    assert.deepEqual(entry(onBoard, theo), [undefined, undefined, locked, locked]);

    host.emit('host:revealPlayerFinal', { playerId: theo.playerId });
    [onBoard, onMaya] = [await screens.board(host), await screens.maya(host)];
    assert.deepEqual([entry(onBoard, maya), entry(onBoard, theo)], [[731, 'maya-secret', locked, locked], [357, 'theo-secret', locked, locked]]);
    assert.deepEqual(entry(onMaya, theo), [357, 'theo-secret', locked, locked]);
  });
}

test('each round starts with the show’s first picker: a random player, then the lowest score, a tie going to the player listed first', { timeout: 5000 }, async t => {
  const asked = [];
  const draws = [2, 0];
  const { client, gameId, host } = await setup(t, { random: n => { asked.push(n); return draws.shift() ?? 0; } });
  const board = client();
  await join(board, gameId, 'board');
  const screen = watch(board);
  const start = async round => {
    host.emit('host:startRound', { round, categories: sampleBoard() });
    return (await state(host)).controlPlayerId;
  };
  const setScores = async scores => {
    const { players } = await state(host);
    players.forEach((p, i) => host.emit('host:updateScore', { playerId: p.id, delta: scores[i] - p.score }));
    assert.deepEqual((await state(host)).players.map(p => p.score), scores);
  };

  // Nobody to pick yet: the host opens the first clue
  assert.equal(await start('JEOPARDY'), null);
  assert.equal(await start('DOUBLE_JEOPARDY'), null);
  assert.deepEqual(asked, []);

  const [ana, ben, cy] = [await seat(client(), gameId, 'Ana'), await seat(client(), gameId, 'Ben'), await seat(client(), gameId, 'Cy')];

  // Jeopardy!: a random player, drawn from everyone listed. Boards and phones are sent who it is.
  assert.equal(await start('JEOPARDY'), cy.playerId);
  assert.equal((await screen(host)).controlPlayerId, cy.playerId);
  assert.equal(await start('JEOPARDY'), ana.playerId);
  assert.deepEqual(asked, [3, 3]);

  // Double Jeopardy!: the lowest score, with no draw
  await setScores([600, 200, 400]);
  assert.equal(await start('DOUBLE_JEOPARDY'), ben.playerId);
  assert.equal((await screen(host)).controlPlayerId, ben.playerId);
  await setScores([-200, 100, 500]);
  assert.equal(await start('DOUBLE_JEOPARDY'), ana.playerId);
  // A tie goes to the player listed first among those tied, wherever they are on the list, and to the first of everyone at $0
  await setScores([600, 100, 100]);
  assert.equal(await start('DOUBLE_JEOPARDY'), ben.playerId);
  await setScores([0, 0, 0]);
  assert.equal(await start('DOUBLE_JEOPARDY'), ana.playerId);
  assert.deepEqual(asked, [3, 3]);

  // Final Jeopardy! has no pick, and the first picker leaving the game leaves nobody in control
  assert.equal(await start('FINAL_JEOPARDY'), null);
  assert.equal(await start('DOUBLE_JEOPARDY'), ana.playerId);
  host.emit('host:removePlayer', { playerId: ana.playerId });
  assert.equal((await state(host)).controlPlayerId, null);
});

test('loading a game starts its first round with that round’s first picker', { timeout: 5000 }, async t => {
  const asked = [];
  const { client, gameId, host } = await setup(t, { random: n => { asked.push(n); return 1; } });
  const rounds = { JEOPARDY: sampleBoard(), DOUBLE_JEOPARDY: sampleBoard(), FINAL_JEOPARDY: sampleBoard() };
  const load = async loaded => {
    assert.equal((await host.emitWithAck('host:loadGame', { game: { title: 'Library' }, rounds: loaded })).ok, true);
    return (await state(host)).controlPlayerId;
  };

  assert.equal(await load(rounds), null);
  assert.deepEqual(asked, []);

  const ana = await seat(client(), gameId, 'Ana');
  const ben = await seat(client(), gameId, 'Ben');
  // Jeopardy!: a random player. A game that opens with Double Jeopardy! starts everyone level at $0: the player listed first.
  assert.equal(await load(rounds), ben.playerId);
  assert.deepEqual(asked, [2]);
  assert.equal(await load({ DOUBLE_JEOPARDY: sampleBoard() }), ana.playerId);
  assert.equal(await load({ FINAL_JEOPARDY: sampleBoard() }), null);
  assert.deepEqual(asked, [2]);
});

test('with player picks on, the player who starts a round in control picks its first clue, and the host can still open any clue', { timeout: 5000 }, async t => {
  const { client, gameId, host } = await setup(t, { random: () => 1 }, { phonesOnly: true, playerPicks: true });
  const anaPhone = client(), benPhone = client();
  const ana = await seat(anaPhone, gameId, 'Ana');
  const ben = await seat(benPhone, gameId, 'Ben');
  const pick = (socket, clueId) => socket.emitWithAck('player:pickClue', { clueId });
  const open = async () => (await state(host)).activeClueId;

  host.emit('host:startRound', { round: 'JEOPARDY', categories: sampleBoard() });
  assert.equal((await state(host)).controlPlayerId, ben.playerId);
  assert.equal((await pick(anaPhone, 'a')).ok, false);
  assert.equal(await open(), null);
  assert.deepEqual(await pick(benPhone, 'a'), { ok: true });
  assert.equal(await open(), 'a');
  host.emit('host:skipClue', {});

  host.emit('host:openClue', { clueId: 'c' });
  assert.equal(await open(), 'c');
  host.emit('host:skipClue', {});

  // Double Jeopardy!: the lowest score picks first
  host.emit('host:updateScore', { playerId: ben.playerId, delta: 400 });
  host.emit('host:startRound', { round: 'DOUBLE_JEOPARDY', categories: sampleBoard() });
  assert.equal((await state(host)).controlPlayerId, ana.playerId);
  assert.equal((await pick(benPhone, 'a')).ok, false);
  assert.equal(await open(), null);
  assert.deepEqual(await pick(anaPhone, 'a'), { ok: true });
  assert.equal(await open(), 'a');
});
