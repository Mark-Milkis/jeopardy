/*
 * Whether each J-Archive game has all 61 clues, for the season lists.
 *
 * J-Archive's season pages carry no completeness marker, so the only source is the game page itself.
 * To stay polite to J-Archive:
 *  - games are checked only when a client asks (the season list asks for rows on screen),
 *  - one request at a time, at least GAP_MS apart, with a bounded queue (callers get 429 when it is full),
 *  - results are remembered in memory and on disk (.data/game-status.json). Complete games never change;
 *    incomplete ones are rechecked after a week, since archive volunteers fill in missing clues.
 * Opening a game's preview records its status too, at no extra cost.
 */
var fs = require('fs');
var path = require('path');

var TOTAL_CLUES = 61;
var GAP_MS = Number(process.env.JARCHIVE_GAP_MS) || 1200;
var MAX_QUEUE = 40;
var INCOMPLETE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
var CACHE_FILE = process.env.GAME_STATUS_CACHE || path.join(process.cwd(), '.data', 'game-status.json');

var cache = loadCache();
var inFlight = new Map();
var queue = [];
var busy = false;
var lastStart = 0;
var saveTimer = null;

function loadCache() {
  try {
    var data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch (e) {
    return {};
  }
}

function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(function () {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
      fs.writeFileSync(CACHE_FILE + '.tmp', JSON.stringify(cache));
      fs.renameSync(CACHE_FILE + '.tmp', CACHE_FILE);
    } catch (e) {
      console.warn('[game-status] Could not save the cache: ' + e.message);
    }
  }, 2000);
}

function countClues(game) {
  return Object.keys(game).filter(function (k) { return k.indexOf('clue_') === 0; }).length;
}

function record(id, clues) {
  cache[id] = { clues: clues, complete: clues === TOTAL_CLUES, checkedAt: Date.now() };
  saveSoon();
  return cache[id];
}

function cached(id) {
  var entry = cache[id];
  if (!entry) return null;
  return entry.complete || Date.now() - entry.checkedAt < INCOMPLETE_TTL_MS ? entry : null;
}

function pump() {
  if (busy || queue.length === 0) return;
  busy = true;
  setTimeout(function () {
    var job = queue.shift();
    lastStart = Date.now();
    job.fetchGame(job.id, function (err, game) {
      busy = false;
      if (err) job.reject(err);
      else job.resolve(record(job.id, countClues(game)));
      pump();
    });
  }, Math.max(0, lastStart + GAP_MS - Date.now()));
}

/** Resolve { clues, complete, checkedAt } for a J-Archive game. fetchGame(id, cb(err, game)) fetches and parses it. */
function check(id, fetchGame) {
  var hit = cached(id);
  if (hit) return Promise.resolve(hit);
  if (inFlight.has(id)) return inFlight.get(id);
  if (queue.length >= MAX_QUEUE) {
    var full = new Error('Too many games are waiting to be checked. Try again shortly.');
    full.status = 429;
    return Promise.reject(full);
  }
  var promise = new Promise(function (resolve, reject) {
    queue.push({ id: id, fetchGame: fetchGame, resolve: resolve, reject: reject });
    pump();
  });
  inFlight.set(id, promise);
  var done = function () { inFlight.delete(id); };
  promise.then(done, done);
  return promise;
}

module.exports = { TOTAL_CLUES: TOTAL_CLUES, countClues: countClues, record: record, cached: cached, check: check };
