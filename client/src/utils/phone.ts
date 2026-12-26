/** Pure helpers for the phones-only screens: type sizes that fit a box, and what kind of file a clue's media is. */

type Face = 'clue' | 'head';

// `average` is the advance of a capital in em, used when there is no canvas to measure with (tests, server rendering)
const FACES: Record<Face, { family: string; weight: number; tracking: number; average: number }> = {
  clue: { family: "'Bitter', Rockwell, 'Roboto Slab', Georgia, serif", weight: 700, tracking: 0.015, average: 0.7 },
  head: { family: "'Anton', Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif", weight: 400, tracking: 0.02, average: 0.5 },
};

let ruler: CanvasRenderingContext2D | null | undefined;
let fontsReady = false;
let fontsLoading: Promise<void> | undefined;
const widths = new Map<string, number>();

/** The width in px of text set in a face at a size, measured with the loaded font. */
function textWidth(text: string, size: number, face: Face) {
  const key = `${face}|${size}|${text}`;
  const known = widths.get(key);
  if (known !== undefined) return known;
  const { family, weight, tracking, average } = FACES[face];
  if (ruler === undefined) ruler = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  let width = text.length * size * average;
  if (ruler) {
    ruler.font = `${weight} ${size}px ${family}`;
    width = ruler.measureText(text).width + text.length * size * tracking;
  }
  if (widths.size > 6000) widths.clear();
  widths.set(key, width);
  return width;
}

export function phoneFontsReady() {
  return fontsReady || typeof document === 'undefined' || !document.fonts;
}

/** Loads the fonts type is measured in. Widths taken before they arrive came from a fallback face, so they are dropped. */
export function loadPhoneFonts() {
  if (phoneFontsReady()) return Promise.resolve();
  fontsLoading ??= Promise.all(Object.values(FACES).map((f) => document.fonts.load(`${f.weight} 16px ${f.family}`)))
    .catch(() => undefined)
    .then(() => {
      fontsReady = true;
      widths.clear();
    });
  return fontsLoading;
}

/** Lines the words take in a line `width` px wide. A word wider than a line breaks across lines. */
function lineCount(words: string[], width: number, size: number, face: Face) {
  const space = textWidth(' ', size, face);
  let lines = 1;
  let used = 0;
  for (const word of words) {
    const w = textWidth(word, size, face);
    if (used > 0 && used + space + w <= width) {
      used += space + w;
      continue;
    }
    if (used > 0) lines += 1;
    const extra = Math.max(0, Math.ceil(w / width) - 1);
    lines += extra;
    used = w - extra * width;
  }
  return lines;
}

const wordsOf = (text: string) => text.toUpperCase().split(/\s+/).filter(Boolean);

export const CLUE_SIZES = [40, 36, 32, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16];

/** The largest type size (px) at which the text fits the box. 16px is the floor; past it the box scrolls. */
export function fitClue(text: string, width: number, height: number, sizes = CLUE_SIZES) {
  const words = wordsOf(text);
  if (width <= 0 || height <= 0 || !words.length) return sizes[Math.floor(sizes.length / 2)];
  for (const size of sizes) {
    if (lineCount(words, width * 0.97, size, 'clue') * size * 1.3 <= height) return size;
  }
  return sizes[sizes.length - 1];
}

/** A part of a category name that is never broken. `gap` says a space came before it; without one it continues the word before. */
type Piece = { text: string; gap: boolean };

/**
 * What a category name may break between: its words, and the parts of a word joined by a hyphen, a slash or an ellipsis,
 * which keep their mark at the end of the line ("NOVELIST-" / "PLAYWRIGHTS"). Nothing breaks inside a piece.
 */
export function headerPieces(title: string): Piece[] {
  return title
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => (word.match(/.+?(?:-+|\/+|\.{3,}|$)/g) ?? [word]).map((text, n) => ({ text, gap: n === 0 })));
}

const joinPieces = (pieces: Piece[]) => pieces.reduce((line, p, n) => (n && p.gap ? `${line} ${p.text}` : line + p.text), '');

/** Packs pieces into lines no wider than `width`. A piece wider than a line still gets a line of its own. */
function wrapPieces(pieces: Piece[], width: number, size: number) {
  const lines: Piece[][] = [];
  let line: Piece[] = [];
  for (const piece of pieces) {
    if (line.length && textWidth(joinPieces([...line, piece]), size, 'head') > width) {
      lines.push(line);
      line = [];
    }
    line.push(piece);
  }
  if (line.length) lines.push(line);
  return lines;
}

/** The longest start of `text` that fits `width` with an ellipsis after it. */
function clipText(text: string, width: number, size: number) {
  let end = text.length;
  while (end > 1 && textWidth(`${text.slice(0, end)}…`, size, 'head') > width) end--;
  return `${text.slice(0, end)}…`;
}

export const HEADER_MAX_SIZE = 16;
export const HEADER_MIN_SIZE = 10;
/** The most a header's type is squeezed sideways. It lets the longest real category names (18 letters) fit the narrowest phone. */
export const HEADER_MIN_SCALE = 0.45;

export type HeaderFit = {
  /** px */
  size: number;
  /** Horizontal squeeze, 1 when the type is not squeezed. */
  scale: number;
  /** The lines to show. They break only between words (or after a hyphen, a slash or an ellipsis). */
  lines: string[];
};

/**
 * Category type for a narrow header cell, sized from the measured font. A name breaks only between whole words, so:
 * 1. the type steps down from 16px to 10px until the whole name fits;
 * 2. at 10px it is squeezed sideways, as the show squeezes long names, down to `HEADER_MIN_SCALE`;
 * 3. a name that still does not fit keeps as many whole words as fit and ends in an ellipsis (a single word wider than the
 *    cell is cut with one). Tapping the header shows the full name at reading size.
 */
export function fitHeader(title: string, width: number, height: number): HeaderFit {
  const pieces = headerPieces(title);
  const usableW = Math.max(1, width - 6) * 0.97;
  const rows = (size: number) => Math.max(1, Math.floor(Math.max(1, height - 6) / (size * 1.1)));
  const widthOf = (lines: string[], size: number) => Math.max(0, ...lines.map((l) => textWidth(l, size, 'head')));

  for (let size = HEADER_MAX_SIZE; size >= HEADER_MIN_SIZE; size--) {
    const lines = wrapPieces(pieces, usableW, size).map(joinPieces);
    if (lines.length <= rows(size) && widthOf(lines, size) <= usableW) return { size, scale: 1, lines };
  }

  // The squeeze lets more fit on a line, so lines are packed for the wider box they will be squeezed from
  const size = HEADER_MIN_SIZE;
  for (let squeeze = 0.95; squeeze > HEADER_MIN_SCALE - 0.001; squeeze -= 0.05) {
    const lines = wrapPieces(pieces, usableW / squeeze, size).map(joinPieces);
    const wide = widthOf(lines, size);
    if (lines.length <= rows(size) && wide <= usableW / squeeze) return { size, scale: Math.min(1, usableW / wide), lines };
  }

  const room = usableW / HEADER_MIN_SCALE;
  const wrapped = wrapPieces(pieces, room, size);
  const kept = wrapped.slice(0, rows(size));
  const cut = wrapped.length > kept.length;
  const lines = kept.map((line, n) => {
    const last = cut && n === kept.length - 1;
    const shown = [...line];
    while (last && shown.length > 1 && textWidth(`${joinPieces(shown)}…`, size, 'head') > room) shown.pop();
    const text = joinPieces(shown) + (last ? '…' : '');
    return textWidth(text, size, 'head') <= room ? text : clipText(text.replace(/…$/, ''), room, size);
  });
  return { size, scale: Math.max(HEADER_MIN_SCALE, Math.min(1, usableW / widthOf(lines, size))), lines };
}

export type MediaKind = 'image' | 'audio' | 'video';

/** Audio and video wait for a tap on each phone; everything else is shown as an image. */
export function mediaKind(url: string): MediaKind {
  const data = /^data:(audio|video|image)\//i.exec(url);
  if (data) return data[1].toLowerCase() as MediaKind;
  if (/\.(mp3|wav|m4a|ogg|oga|aac|flac)(\?|#|$)/i.test(url)) return 'audio';
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(url)) return 'video';
  return 'image';
}
