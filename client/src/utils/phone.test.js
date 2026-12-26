import assert from 'node:assert/strict';
import test from 'node:test';
import { HEADER_MAX_SIZE, HEADER_MIN_SCALE, HEADER_MIN_SIZE, fitHeader, headerPieces } from './phone.ts';

// Without a canvas the type is measured as characters x size x half an em, which is close to Anton's capitals
const advance = (text, size) => text.length * size * 0.5;

// The header cell of the phone board at a viewport width: six columns with 3px gaps, and a row of 17% of the width
const cellAt = (viewport) => ({ width: (viewport - 21) / 6, height: Math.min(76, Math.max(52, viewport * 0.17)) });
const PHONES = [320, 360, 390, 428, 844];

// The longest single words and hyphenated names found in the J! Archive seasons
const REAL = [
  'PHOTOSYNTHESIS',
  'INTERNATIONALITIES',
  'TELECOMMUNICATIONS',
  'THIRTYSOMETHING',
  'AUTOBIOGRAPHICAL',
  'NOT-QUITE-GRAMMY-WINNING',
  'NOVELIST-PLAYWRIGHTS',
  'WILL...OF...FORTUNE!',
  'SSSSSSSSNAKES!!!!!',
  'MUSIC/TELEVISION',
  'WORLD CAPITALS',
];
// Longer than anything on the show
const EXTREME = ['ANTIDISESTABLISHMENTARIANISM', 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS', 'FAMOUS AMERICANS AND THEIR EXTRAORDINARY ACHIEVEMENTS IN THE ARTS'];

/** True when every line is a run of whole pieces of the name, in order: nothing is broken inside a word. */
function breaksOnlyBetweenPieces(name, lines) {
  const pieces = headerPieces(name);
  let at = 0;
  return lines.every((line, n) => {
    const shown = n === lines.length - 1 ? line.replace(/…$/, '') : line;
    let text = '';
    while (at < pieces.length && text.length < shown.length) {
      text += (text && pieces[at].gap ? ' ' : '') + pieces[at].text;
      at++;
    }
    return text === shown;
  });
}

test('a category name may break between words, and after a hyphen, a slash or an ellipsis, but not inside a word', () => {
  const texts = (name) => headerPieces(name).map((p) => p.text);
  assert.deepEqual(texts('Photosynthesis'), ['PHOTOSYNTHESIS']);
  assert.deepEqual(texts('World   capitals'), ['WORLD', 'CAPITALS']);
  assert.deepEqual(texts('Novelist-playwrights'), ['NOVELIST-', 'PLAYWRIGHTS']);
  assert.deepEqual(texts('Music/television'), ['MUSIC/', 'TELEVISION']);
  assert.deepEqual(texts('Will...of...fortune!'), ['WILL...', 'OF...', 'FORTUNE!']);
  assert.deepEqual(texts('Rock - roll'), ['ROCK', '-', 'ROLL']);
  assert.deepEqual(
    headerPieces('Novelist-playwrights').map((p) => p.gap),
    [true, false],
  );
});

test('the longest real category names are shown whole, breaking only between words, at every phone width', () => {
  for (const viewport of PHONES) {
    const { width, height } = cellAt(viewport);
    for (const name of REAL) {
      const { lines } = fitHeader(name, width, height);
      assert.ok(breaksOnlyBetweenPieces(name, lines), `${name} at ${viewport}px: ${JSON.stringify(lines)}`);
      assert.equal(lines.join('').replace(/\s/g, ''), name.replace(/\s/g, ''), `${name} at ${viewport}px loses nothing: ${JSON.stringify(lines)}`);
    }
  }
});

test('a header that does not fit at the smallest size is squeezed sideways before it is cut', () => {
  for (const viewport of [320, 360, 390]) {
    const { width, height } = cellAt(viewport);
    const usable = (width - 6) * 0.97;
    for (const name of ['PHOTOSYNTHESIS', 'THIRTYSOMETHING', 'AUTOBIOGRAPHICAL', 'INTERNATIONALITIES']) {
      const { size, scale, lines } = fitHeader(name, width, height);
      assert.equal(size, HEADER_MIN_SIZE, `${name} at ${viewport}px keeps the smallest size`);
      assert.ok(scale < 1 && scale >= HEADER_MIN_SCALE, `${name} at ${viewport}px is squeezed to ${scale}`);
      assert.deepEqual(lines, [name], `${name} at ${viewport}px stays on one line, whole`);
      assert.ok(advance(name, size) * scale <= usable + 0.01, `${name} at ${viewport}px fits the cell once squeezed`);
    }
  }
});

test('a header that fits is not squeezed, and the type steps down only as far as it must', () => {
  const { width, height } = cellAt(390);
  assert.deepEqual(fitHeader('SPORTS', width, height), { size: HEADER_MAX_SIZE, scale: 1, lines: ['SPORTS'] });
  const wrapped = fitHeader('WORLD CAPITALS', width, height);
  assert.equal(wrapped.scale, 1);
  assert.deepEqual(wrapped.lines, ['WORLD', 'CAPITALS']);
  assert.ok(wrapped.size > HEADER_MIN_SIZE && wrapped.size < HEADER_MAX_SIZE, `size ${wrapped.size}`);
});

test('the type never goes below the smallest size, is squeezed only at that size and never past the floor, and fits its cell', () => {
  for (const viewport of PHONES) {
    const { width, height } = cellAt(viewport);
    for (const name of [...REAL, ...EXTREME]) {
      const { size, scale, lines } = fitHeader(name, width, height);
      assert.ok(size >= HEADER_MIN_SIZE && size <= HEADER_MAX_SIZE, `${name} at ${viewport}px: size ${size}`);
      assert.ok(scale >= HEADER_MIN_SCALE && scale <= 1, `${name} at ${viewport}px: scale ${scale}`);
      assert.ok(scale === 1 || size === HEADER_MIN_SIZE, `${name} at ${viewport}px squeezes only at the smallest size`);
      assert.ok(lines.length <= Math.floor((height - 6) / (size * 1.1)), `${name} at ${viewport}px fits the rows of its cell`);
      for (const line of lines) assert.ok(advance(line, size) * scale <= (width - 6) * 0.97 + 0.01, `${name} at ${viewport}px: "${line}" fits the cell`);
    }
  }
});

test('a word wider than the cell even at the floor is cut with an ellipsis on one line, never broken across lines', () => {
  const { width, height } = cellAt(320);
  const { size, scale, lines } = fitHeader('SUPERCALIFRAGILISTICEXPIALIDOCIOUS', width, height);
  assert.equal(size, HEADER_MIN_SIZE);
  assert.ok(scale >= HEADER_MIN_SCALE && scale < HEADER_MIN_SCALE + 0.05, `scale ${scale}`);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^SUPER.*…$/);
});

test('a name with more words than the cell has rows keeps whole words and ends in an ellipsis', () => {
  const { width, height } = cellAt(320);
  const name = 'FAMOUS AMERICANS AND THEIR EXTRAORDINARY ACHIEVEMENTS IN THE ARTS';
  const { lines } = fitHeader(name, width, height);
  assert.ok(lines.at(-1).endsWith('…'), JSON.stringify(lines));
  assert.ok(breaksOnlyBetweenPieces(name, lines), JSON.stringify(lines));
});
