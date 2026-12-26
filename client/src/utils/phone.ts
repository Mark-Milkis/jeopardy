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

/**
 * Category type for a narrow header cell: a size in px and how many lines the cell holds at that size. Whole words first,
 * down to 10px. A word too long to fit even then must break; it breaks into as few lines as it can, at the biggest size
 * that keeps that count. The header never goes below 10px, and a name that still does not fit ends in an ellipsis:
 * a tap on the header shows the full name at reading size.
 */
export function fitHeader(title: string, width: number, height: number) {
  const words = wordsOf(title);
  const usableW = Math.max(1, width - 6) * 0.97;
  const usableH = Math.max(1, height - 6);
  const room = (size: number) => Math.max(1, Math.floor(usableH / (size * 1.1)));
  for (let size = 16; size >= 10; size--) {
    if (Math.max(0, ...words.map((w) => textWidth(w, size, 'head'))) > usableW) continue;
    if (lineCount(words, usableW, size, 'head') <= room(size)) return { size, lines: room(size) };
  }
  const fewest = lineCount(words, usableW, 10, 'head');
  for (let size = 14; size > 10; size--) {
    const lines = lineCount(words, usableW, size, 'head');
    if (lines <= fewest && lines <= room(size)) return { size, lines: room(size) };
  }
  return { size: 10, lines: room(10) };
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
