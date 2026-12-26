/** WCAG 2.x contrast ratio between two #rrggbb colours. */
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function luminance(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const ratio = (a: string, b: string) => contrast(a, b).toFixed(1);

/** AAA is 7, AA is 4.5 (3 for large text and UI components). */
export function grade(value: number, large = false) {
  if (value >= 7) return 'AAA';
  if (value >= 4.5) return 'AA';
  if (large && value >= 3) return 'AA large';
  if (value >= 3) return 'UI only';
  return 'Fail';
}
