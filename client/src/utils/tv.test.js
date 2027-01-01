import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const gate = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function redirect(hash, supported) {
  let target;
  const CSS = { supports: (property, value) => supported.includes(`${property}:${value}`) };
  const location = { hash, pathname: '/', replace: url => { target = url; } };
  runInNewContext(gate, { window: { CSS }, CSS, location });
  return target;
}

test('before module startup, legacy browsers get the TV keypad or the board with leading zeros intact', () => {
  assert.ok(html.indexOf(gate) < html.indexOf('type="module"'));
  for (const hash of ['', '#/', '#/board', '#/board/']) assert.equal(redirect(hash, []), '/tv/');
  assert.equal(redirect('#/board/0012', ['container-type:size']), '/tv/#/board/0012');
  for (const hash of ['#/play', '#/play/0012', '#/host/0012?key=private', '#/seasons', '#/editor/2', '#/lab']) {
    assert.equal(redirect(hash, []), '/tv/#/unsupported');
  }
});

test('working container units keep every route on the main app even without color-mix', () => {
  for (const hash of ['', '#/board/0000', '#/host', '#/play/0001', '#/seasons', '#/editor', '#/lab']) {
    assert.equal(redirect(hash, ['container-type:size', 'width:1cqw']), undefined);
  }
});

test('TV loads a classic script and stylesheet without modern layout requirements', () => {
  const page = read('../public/tv/index.html');
  assert.match(page, /<script src="\/tv\/board\.js"><\/script>/);
  assert.match(page, /href="\/tv\/board\.css"/);
  const css = read('../public/tv/board.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /@(?:layer|property|container)|\b(?:color-mix|clamp|min|max|where|has)\(|\d(?:cq[wh]|dvh)|display:\s*grid|\b(?:gap|inset|aspect-ratio):/i);
});
