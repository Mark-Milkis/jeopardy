const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const https = require('node:https');
const test = require('node:test');
const express = require('express');
const api = require('./api');
const proxy = require('./proxy');

async function listen(t, handler) {
  const server = http.createServer(handler).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  return server.address().port;
}

test('archive links use the same-origin media proxy, including old HTTP links', async t => {
  const upstream = await listen(t, (req, res) => {
    assert.equal(req.headers.host, 'www.j-archive.com');
    if (req.url === '/showgame.php?game_id=123') {
      res.end(`<div id="jeopardy_round"><table class="round">
        <tr><td><a href="http://www.j-archive.com/media/category.jpg">Photo</a></td></tr>
        <tr><td><table><tr><td class="clue_value_daily_double"></td></tr>
        <tr><td id="clue_J_1_1" class="clue_text"><a href="https://www.j-archive.com/media/song.mp3">Triple Stumper</a></td>
        <td class="correct_response">Song</td></tr></table></td></tr>
      </table></div>`);
    } else if (req.url === '/media/song.mp3') {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.end('ID3');
    } else {
      req.socket.destroy();
    }
  });
  // Keep both the scraper and proxy on their HTTPS paths without depending on the public archive.
  t.mock.method(https, 'request', (options, callback) => http.request({
    hostname: '127.0.0.1', port: upstream, path: options.path, headers: options.headers
  }, callback));
  const app = express();
  app.get('/api/games/:id', api.game);
  app.get('/media/*', proxy);
  const base = `http://127.0.0.1:${await listen(t, app)}`;
  const game = await (await fetch(`${base}/api/games/123`)).json();
  assert.deepEqual(game.category_J_1.media, ['/media/category.jpg']);
  const clue = game.clue_J_1_1;
  assert.equal(clue.triple_stumper, true);
  assert.equal(clue.daily_double, true);
  assert.equal(clue.correct_response, 'Song');
  assert.deepEqual(clue.media, ['/media/song.mp3']);
  const media = await fetch(base + clue.media[0], { redirect: 'error' });
  assert.equal(media.headers.get('content-type'), 'audio/mpeg');
  assert.equal(await media.text(), 'ID3');
  assert.equal((await fetch(`${base}/media/unreachable.jpg`)).status, 502);
});
