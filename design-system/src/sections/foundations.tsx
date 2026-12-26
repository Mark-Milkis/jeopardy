import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { contrast, grade, ratio } from '@/lib/contrast';
import { cn } from '@/lib/utils';
import { Code, Subhead } from '@/components/guide';

type Swatch = { token: string; hex: string; role: string };

const groups: { title: string; note: string; swatches: Swatch[] }[] = [
  {
    title: 'Studio blue',
    note: 'The set. Every screen sits on this ramp; the lightest steps are for text on blue.',
    swatches: [
      { token: 'studio-950', hex: '#05002e', role: 'Page background' },
      { token: 'studio-900', hex: '#09004a', role: 'Bars, lists, cards' },
      { token: 'studio-800', hex: '#0d0063', role: 'Inputs, popovers, tiles' },
      { token: 'studio-700', hex: '#110077', role: 'Category cells, table head' },
      { token: 'studio-600', hex: '#120081', role: 'Board cells' },
      { token: 'studio-500', hex: '#2a22b8', role: 'Interactive blue' },
      { token: 'studio-400', hex: '#5a4da8', role: 'Played clues' },
      { token: 'studio-300', hex: '#a9a3e6', role: 'Secondary text' },
      { token: 'studio-200', hex: '#d4d0fb', role: 'Labels on blue' },
    ],
  },
  {
    title: 'Gold',
    note: 'Money and the one primary action. Never decoration.',
    swatches: [
      { token: 'gold', hex: '#f0a30a', role: 'Board dollar values' },
      { token: 'gold-bright', hex: '#ffc928', role: 'Primary, focus, headings' },
      { token: 'gold-deep', hex: '#b87a00', role: 'Pending fill' },
      { token: 'gold-ink', hex: '#1c1300', role: 'Text on gold' },
    ],
  },
  {
    title: 'Signals',
    note: 'Right, wrong, Daily Double, media. Each has a dark fill for buttons and a bright tint for text on blue.',
    swatches: [
      { token: 'correct', hex: '#0f7a14', role: 'Correct button, fill' },
      { token: 'correct-bright', hex: '#6be27a', role: 'Armed buzzer ring' },
      { token: 'incorrect', hex: '#b01212', role: 'Incorrect button, fill' },
      { token: 'incorrect-bright', hex: '#ff8a8a', role: 'Negative scores' },
      { token: 'dd', hex: '#a71371', role: 'Daily Double marker' },
      { token: 'media', hex: '#29d3ee', role: 'Media clue marker' },
    ],
  },
  {
    title: 'Paper and ink',
    note: 'Modals, forms and tables read like printed cards laid on the set.',
    swatches: [
      { token: 'paper', hex: '#f4f4f8', role: 'Modal and form surface' },
      { token: 'paper-2', hex: '#e6e6ee', role: 'Muted paper' },
      { token: 'ink', hex: '#121319', role: 'Text on paper' },
      { token: 'ink-2', hex: '#3a3c4f', role: 'Secondary text on paper' },
      { token: 'rule', hex: '#c3c3d2', role: 'Dividers on paper' },
      { token: 'grout', hex: '#020202', role: 'Grout, hard shadows' },
    ],
  },
];

const best = (hex: string) => (contrast('#ffffff', hex) >= contrast('#121319', hex) ? '#ffffff' : '#121319');

/** Blend a translucent foreground (alpha) over a solid background, for border contrast. */
function mix(fg: string, bg: string, alpha: number) {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = (i: number) => Math.round(p(fg, i) * alpha + p(bg, i) * (1 - alpha)).toString(16).padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}

type Pair = { use: string; fg: string; bg: string; large?: boolean; ui?: boolean };
const pairs: Pair[] = [
  { use: 'Body text on page', fg: '#f6f5ff', bg: '#05002e' },
  { use: 'Labels on blue', fg: '#d4d0fb', bg: '#05002e' },
  { use: 'Secondary text on bars', fg: '#a9a3e6', bg: '#09004a' },
  { use: 'Board dollar value on cell', fg: '#f0a30a', bg: '#1a0fa0', large: true },
  { use: 'Headings, focus ring on page', fg: '#ffc928', bg: '#05002e' },
  { use: 'Primary button label', fg: '#1c1300', bg: '#ffc928' },
  { use: 'Secondary button label', fg: '#ffffff', bg: '#2a22b8' },
  { use: 'Correct button label', fg: '#ffffff', bg: '#0f7a14' },
  { use: 'Incorrect button label', fg: '#ffffff', bg: '#b01212' },
  { use: 'Daily Double badge', fg: '#ffffff', bg: '#a71371' },
  { use: 'OK status text on bars', fg: '#8bf09a', bg: '#09004a' },
  { use: 'Error text on bars', fg: '#ff9a9a', bg: '#09004a' },
  { use: 'Negative score on podium', fg: '#ff8a8a', bg: '#07004a', large: true },
  { use: 'Input border on field (studio)', fg: mix('#ffffff', '#0d0063', 0.45), bg: '#0d0063', ui: true },
  { use: 'Body text on paper', fg: '#121319', bg: '#f4f4f8' },
  { use: 'Secondary text on paper', fg: '#3a3c4f', bg: '#f4f4f8' },
  { use: 'OK text on paper', fg: '#0a5410', bg: '#f4f4f8' },
  { use: 'Error text on paper', fg: '#a50f0f', bg: '#f4f4f8' },
  { use: 'Input border on field (paper)', fg: '#6f7088', bg: '#ffffff', ui: true },
];

export function Palette() {
  return (
    <div className="space-y-12">
      {groups.map((g) => (
        <div key={g.title}>
          <Subhead title={g.title}>{g.note}</Subhead>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
            {g.swatches.map((s) => {
              const on = best(s.hex);
              return (
                <li key={s.token} className="overflow-hidden rounded-md border border-white/20">
                  <div className="flex h-24 flex-col justify-between p-2.5" style={{ background: s.hex, color: on }}>
                    <span className="font-display text-2xl leading-none">Aa</span>
                    <span className="font-ui text-sm font-semibold tracking-wide">
                      {on === '#ffffff' ? 'White' : 'Ink'} {ratio(on, s.hex)}:1
                    </span>
                  </div>
                  <div className="bg-studio-900 px-2.5 py-2">
                    <p className="font-ui text-base font-bold uppercase leading-tight tracking-[0.04em]">{s.token}</p>
                    <p className="font-mono text-[0.8125rem] text-studio-300">{s.hex}</p>
                    <p className="mt-0.5 text-[0.8125rem] leading-snug text-studio-200">{s.role}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ContrastTable() {
  return (
    <div>
      <Subhead title="Contrast of real pairings">
        Computed from the token values (WCAG 2.x). Board values are display-size type; borders and focus rings need 3:1.
      </Subhead>
      <div className="overflow-x-auto rounded-lg border border-white/20">
        <table className="w-full min-w-[40rem] border-collapse text-left text-base">
          <thead className="bg-studio-700 font-ui text-base uppercase tracking-[0.08em] text-gold-bright">
            <tr>
              <th className="px-4 py-2.5 font-bold">Pairing</th>
              <th className="px-4 py-2.5 font-bold">Sample</th>
              <th className="px-4 py-2.5 text-right font-bold">Ratio</th>
              <th className="px-4 py-2.5 font-bold">Result</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map((p) => {
              const r = contrast(p.fg, p.bg);
              const g = p.ui ? (r >= 3 ? 'AA UI (3:1)' : 'Fail') : grade(r, p.large);
              return (
                <tr key={p.use} className="border-t border-white/10">
                  <td className="px-4 py-2">{p.use}</td>
                  <td className="px-4 py-2">
                    <span
                      className="inline-block min-w-20 rounded-sm px-2 py-0.5 text-center font-ui text-lg font-bold"
                      style={{ background: p.bg, color: p.fg, outline: p.ui ? `2px solid ${p.fg}` : undefined, outlineOffset: -2 }}
                    >
                      Aa 200
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">{r.toFixed(1)}:1</td>
                  <td className="px-4 py-2">
                    <Badge variant={g === 'Fail' ? 'bad' : g === 'AAA' ? 'ok' : 'outline'}>{g}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const roles = [
  {
    token: 'font-display',
    name: 'Display',
    face: 'Anton',
    stack: "Anton, Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif",
    use: 'Board values, category titles, scores, screen headlines. Always uppercase on the board.',
    cls: 'font-display text-5xl uppercase leading-none tracking-[0.02em] text-gold-bright text-shadow-hard',
    sample: 'Daily Double',
    stands: 'Stands in for the condensed grotesque the show uses on the board.',
  },
  {
    token: 'font-clue',
    name: 'Clue',
    face: 'Bitter Bold',
    stack: "Bitter, Rockwell, 'Roboto Slab', Georgia, serif",
    use: 'Clue text on the TV, the host clue card and Final Jeopardy answers. Uppercase, loose leading.',
    cls: 'font-clue text-3xl font-bold uppercase leading-[1.25] tracking-[0.015em] text-balance',
    sample: 'This peer financed the search for a boy king',
    stands: 'Stands in for the serif the show uses for clue text.',
  },
  {
    token: 'font-ui',
    name: 'Interface',
    face: 'Barlow Condensed',
    stack: "'Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', 'Segoe UI', sans-serif",
    use: 'Buttons, labels, tabs, table heads, badges. Uppercase with wide tracking.',
    cls: 'font-ui text-3xl font-bold uppercase tracking-[0.08em]',
    sample: 'Open buzzers',
    stands: 'Stands in for the DIN-style condensed sans used on buttons.',
  },
  {
    token: 'font-sans',
    name: 'Body',
    face: 'Barlow',
    stack: "Barlow, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    use: 'Paragraphs, form values, table cells, helper text. Sentence case, 16px and up.',
    cls: 'font-sans text-xl leading-relaxed',
    sample: 'Players enter wagers on their own devices; the category is on the TV.',
    stands: 'Reads cleanly at small sizes next to the condensed faces.',
  },
];

const scale: { token: string; spec: string; font: string; where: string }[] = [
  { token: 'board-value', spec: 'min(46cqh, 30cqw) of the tile', font: 'Display', where: 'TV board dollar values' },
  { token: 'board-category', spec: '12.5 to 21cqh by title length', font: 'Display', where: 'TV category headers' },
  { token: 'clue-tv', spec: '4.4 to 6.4cqh by clue length', font: 'Clue Bold', where: 'TV clue text' },
  { token: 'h1 / h2', spec: '3rem / 2.25rem, leading 1', font: 'Display', where: 'Screen and section headings' },
  { token: 'h3', spec: '1.5rem, tracking .06em', font: 'Interface Bold', where: 'Subheads, list titles' },
  { token: 'clue-host', spec: '1.25rem, leading 1.375', font: 'Clue Bold', where: 'Host and player clue card' },
  { token: 'button', spec: '1.0625 to 1.5rem, tracking .06em', font: 'Interface Bold', where: 'All buttons' },
  { token: 'label', spec: '0.9375rem, tracking .08em', font: 'Interface Bold', where: 'Field labels, table heads' },
  { token: 'body', spec: '1rem to 1.125rem, leading 1.5 to 1.65', font: 'Body', where: 'Everything else' },
  { token: 'caption', spec: '0.8125 to 0.9375rem', font: 'Body', where: 'Helper text. Never below 13px.' },
];

export function TypeRoles() {
  return (
    <div className="space-y-12">
      <ul className="grid gap-4 lg:grid-cols-2">
        {roles.map((r) => (
          <li key={r.token} className="rounded-lg border border-white/20 bg-studio-900/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="font-ui text-2xl font-bold uppercase tracking-[0.06em]">{r.name}</h3>
              <p className="font-mono text-[0.8125rem] text-studio-300">
                {r.token} · {r.face}
              </p>
            </div>
            <p className={cn('mt-4 min-h-24 [overflow-wrap:anywhere]', r.cls)}>{r.sample}</p>
            <p className="mt-4 text-base leading-snug text-studio-200">{r.use}</p>
            <p className="mt-1 text-[0.9375rem] leading-snug text-muted-foreground">{r.stands}</p>
            <p className="mt-3 font-mono text-[0.8125rem] leading-snug text-studio-300">Fallback: {r.stack}</p>
          </li>
        ))}
      </ul>

      <div>
        <Subhead title="Type scale">
          TV sizes are container-query units of the 16:9 frame, so one layout holds from a laptop to a 4K display. Everything else is rem.
        </Subhead>
        <div className="overflow-x-auto rounded-lg border border-white/20">
          <table className="w-full min-w-[36rem] border-collapse text-left text-base">
            <thead className="bg-studio-700 font-ui uppercase tracking-[0.08em] text-gold-bright">
              <tr>
                <th className="px-4 py-2.5 font-bold">Token</th>
                <th className="px-4 py-2.5 font-bold">Size</th>
                <th className="px-4 py-2.5 font-bold">Face</th>
                <th className="px-4 py-2.5 font-bold">Used for</th>
              </tr>
            </thead>
            <tbody>
              {scale.map((s) => (
                <tr key={s.token} className="border-t border-white/10">
                  <td className="px-4 py-2 font-mono text-[0.9375rem] text-studio-200">{s.token}</td>
                  <td className="px-4 py-2">{s.spec}</td>
                  <td className="px-4 py-2">{s.font}</td>
                  <td className="px-4 py-2 text-muted-foreground">{s.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="max-w-[68ch] text-base leading-relaxed text-muted-foreground">
        All four faces are SIL Open Font License 1.1, self-hosted as WOFF2 from <Code>/fonts</Code> with <Code>font-display: swap</Code>, so nothing loads from a third party at game time. The license texts ship next to the files.
      </p>
    </div>
  );
}

export function ShapeDepthMotion() {
  return (
    <div className="grid gap-8 md:grid-cols-3">
      <div>
        <Subhead title="Shape">Small radii: 4px on controls, 8px on panels, full only on badges and switches. Edges are crisp, like screens and signage.</Subhead>
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid size-20 place-items-center rounded-sm border-2 border-input font-mono text-[0.8125rem]">3px</div>
          <div className="grid size-20 place-items-center rounded-md border-2 border-input font-mono text-[0.8125rem]">4px</div>
          <div className="grid size-20 place-items-center rounded-lg border-2 border-input font-mono text-[0.8125rem]">8px</div>
          <Badge variant="secondary">Full</Badge>
        </div>
      </div>
      <div>
        <Subhead title="Depth">Hard offsets, never soft glows: a black key under buttons, a black drop under type on blue, and a quiet inset on board tiles.</Subhead>
        <div className="flex flex-wrap items-center gap-5">
          <Button>Key shadow</Button>
          <span className="font-display text-4xl uppercase text-gold text-shadow-hard">$800</span>
          <div className="h-16 w-24 bg-board-cell shadow-tile" />
        </div>
      </div>
      <div>
        <Subhead title="Motion">
          One vocabulary, 150 to 220 ms for UI, looped only for state that needs attention. Reduced motion collapses all of it.
        </Subhead>
        <ul className="space-y-2.5 text-base">
          <li className="flex items-center gap-3">
            <span className="size-5 shrink-0 animate-rise rounded-full bg-primary" aria-hidden />
            <span>
              <Code>rise</Code> 220 ms. Dialogs, new rows.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="size-5 shrink-0 animate-armed rounded-full bg-correct" aria-hidden />
            <span>
              <Code>armed</Code> Buzzer is open.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="size-5 shrink-0 animate-lamp rounded-full bg-gold-bright" aria-hidden />
            <span>
              <Code>lamp</Code> Daily Double splash.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
