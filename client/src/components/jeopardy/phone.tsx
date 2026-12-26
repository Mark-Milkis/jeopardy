import * as React from 'react';
import { CheckIcon, PauseIcon, PlayIcon, XIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useElementSize } from '@/hooks/useMedia';
import { cn } from '@/lib/utils';
import { rankOf, sortedByScore, usd } from '@/utils/game';
import type { Category, Player } from '@/types';

/**
 * Phones-only rooms: what the audience board shows on a TV, drawn for a phone held in the hand. These parts are plain
 * display. They size themselves from the box they are given, so a real phone, the multiplayer lab's seats, a phone on its
 * side and a tablet all lay out from their own size.
 */

/* ---------- Shared phone pieces ---------- */

export function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{children}</h2>;
}

export function Centered({ children, className }: React.ComponentProps<'div'>) {
  return <div className={cn('flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto p-4', className)}>{children}</div>;
}

/* ---------- Fitting type to a box ---------- */

/** Lines needed to wrap the words at `perLine` characters. A word longer than a line breaks across lines. */
function wrapLines(words: string[], perLine: number) {
  let lines = 1;
  let used = 0;
  for (const word of words) {
    let rest = word.length;
    if (used > 0 && used + 1 + rest <= perLine) {
      used += 1 + rest;
      continue;
    }
    if (used > 0) lines += 1;
    while (rest > perLine) {
      lines += 1;
      rest -= perLine;
    }
    used = rest;
  }
  return lines;
}

const CLUE_SIZES = [40, 36, 32, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16];

/** The largest type size (px) at which the text still fits the box. Bitter capitals run about 0.68em wide. 16px is the floor; past it the box scrolls. */
export function fitClue(text: string, width: number, height: number, sizes = CLUE_SIZES) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  if (width <= 0 || height <= 0 || !words.length) return sizes[Math.floor(sizes.length / 2)];
  for (const size of sizes) {
    const perLine = Math.max(1, Math.floor(width / (size * 0.68)));
    if (wrapLines(words, perLine) * size * 1.3 <= height) return size;
  }
  return sizes[sizes.length - 1];
}

/**
 * Category type for a narrow header cell (px). Whole words first. A long word breaks across lines only when it must,
 * and the type never drops below 10px: a tap on the header shows the full name at reading size.
 */
export function fitHeader(title: string, width: number, height: number) {
  const words = title.toUpperCase().split(/\s+/).filter(Boolean);
  const usableW = Math.max(1, width - 6);
  const usableH = Math.max(1, height - 6);
  const longest = Math.max(1, ...words.map((w) => w.length));
  for (const whole of [true, false]) {
    for (let size = whole ? 16 : 14; size >= (whole ? 11 : 10); size--) {
      const perLine = Math.max(1, Math.floor(usableW / (size * 0.5)));
      if (whole && longest > perLine) continue;
      if (wrapLines(words, perLine) * size * 1.1 <= usableH) return size;
    }
  }
  return 10;
}

/* ---------- Media ---------- */

export type MediaKind = 'image' | 'audio' | 'video';

export function mediaKind(url: string): MediaKind {
  const data = /^data:(audio|video|image)\//i.exec(url);
  if (data) return data[1].toLowerCase() as MediaKind;
  if (/\.(mp3|wav|m4a|ogg|oga|aac|flac)(\?|#|$)/i.test(url)) return 'audio';
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(url)) return 'video';
  return 'image';
}

/**
 * One clue attachment. Images show inline. Audio and video wait for a tap on this phone, because phones block autoplay.
 * A file that will not load becomes a labelled notice instead of a broken box.
 */
export function ClueMedia({ url, imageHeight }: { url: string; imageHeight: number }) {
  const kind = mediaKind(url);
  const [failed, setFailed] = React.useState(false);
  const [playing, setPlaying] = React.useState(false);
  const player = React.useRef<HTMLMediaElement | null>(null);

  if (failed) {
    return (
      <p role="status" className="border-2 border-incorrect-bright bg-grout/40 px-3 py-2 font-ui text-base font-bold uppercase tracking-[0.1em] text-incorrect-bright">
        {kind === 'image' ? 'Image unavailable' : kind === 'audio' ? 'Audio unavailable' : 'Video unavailable'}
      </p>
    );
  }
  if (kind === 'image') {
    return <img src={url} alt="Clue media" onError={() => setFailed(true)} style={{ maxHeight: imageHeight }} className="max-w-full border-2 border-white object-contain shadow-[0_4px_0_#020202]" />;
  }

  const toggle = () => {
    const el = player.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setFailed(true));
    else el.pause();
  };
  const events = { onPlay: () => setPlaying(true), onPause: () => setPlaying(false), onEnded: () => setPlaying(false), onError: () => setFailed(true) };
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2">
      {kind === 'video' ? (
        <video ref={(el) => { player.current = el; }} src={url} playsInline preload="metadata" {...events} style={{ maxHeight: imageHeight }} className="max-w-full border-2 border-white bg-grout" />
      ) : (
        <audio ref={(el) => { player.current = el; }} src={url} preload="none" {...events} />
      )}
      <Button type="button" variant="secondary" size="lg" onClick={toggle} className="w-full">
        {playing ? <PauseIcon /> : <PlayIcon />}
        {playing ? 'Pause' : kind === 'video' ? 'Play video' : 'Play audio'}
      </Button>
    </div>
  );
}

/* ---------- Status ---------- */

const barBase = 'flex h-14 shrink-0 items-center justify-center gap-2 overflow-hidden px-4 text-center font-ui text-lg font-bold uppercase leading-tight tracking-[0.08em]';
const barTones = {
  quiet: 'bg-studio-900 text-studio-200',
  ok: 'bg-correct text-white',
  bad: 'bg-incorrect text-white',
  gold: 'bg-gold-bright text-gold-ink',
};

/** A full-width line of state under the clue, always the same height so the clue above does not resize. Every tone carries words, never colour alone. */
export function StatusBar({ tone = 'quiet', children }: { tone?: keyof typeof barTones; children: React.ReactNode }) {
  return (
    <p role="status" className={cn(barBase, barTones[tone])}>
      <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}

export function AnsweringBar({ name, you }: { name: string; you: boolean }) {
  return (
    <p role="status" className={cn(barBase, barTones.gold)}>
      <span className="min-w-0 truncate font-display text-2xl leading-none tracking-[0.02em]">{you ? 'You' : name}</span>
      <span className="shrink-0 tracking-[0.14em]">{you ? 'are answering' : 'answering'}</span>
    </p>
  );
}

/** Stands where the buzzer would, when nobody here can buzz (Daily Double). */
export function PadNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex min-h-20 shrink-0 items-center justify-center bg-background px-4 py-3 text-center text-base leading-snug text-muted-foreground phone-landscape:min-h-0 phone-landscape:w-[34cqw] phone-landscape:max-w-72">
      {children}
    </p>
  );
}

/* ---------- The clue ---------- */

const captionLine = 'flex shrink-0 items-baseline justify-center gap-3 px-4 pt-3 font-ui text-[0.9375rem] font-semibold uppercase leading-tight tracking-[0.12em] text-studio-200 text-shadow-hard';

/**
 * The clue as the audience board shows it: category and value, the text in the clue's own type, then its media.
 * Long clues step the type down to a 16px floor and then scroll inside the card, so the pad below never moves.
 */
export function PhoneClueCard({ category, label, text, media = [], children, className }: {
  category: string;
  label: string;
  text?: string;
  media?: string[];
  children?: React.ReactNode;
  className?: string;
}) {
  const [setBox, box] = useElementSize<HTMLDivElement>();
  const clue = (text ?? '').trim();
  const imageHeight = Math.round(Math.min(224, Math.max(96, box.h * 0.36)));
  const reserved = media.reduce((sum, url) => {
    const kind = mediaKind(url);
    return sum + 12 + (kind === 'audio' ? 56 : kind === 'video' ? imageHeight + 64 : imageHeight);
  }, 0);
  const size = fitClue(clue, box.w - 32, box.h - 24 - reserved);
  return (
    <section aria-label="Clue" className={cn('flex min-h-0 flex-col bg-board-screen', className)}>
      <header className={captionLine}>
        <span className="min-w-0 truncate">{category}</span>
        <span className="shrink-0 text-gold-bright">{label}</span>
      </header>
      <div ref={setBox} className="flex min-h-0 flex-1 overflow-y-auto">
        <div className={cn('m-auto flex w-full flex-col items-center gap-3 px-4 py-3 text-center', !box.w && 'opacity-0')}>
          <p className="font-clue font-bold uppercase leading-[1.3] tracking-[0.015em] text-white text-shadow-hard text-balance [overflow-wrap:anywhere]" style={{ fontSize: size }}>
            {clue}
          </p>
          {media.map((url) => (
            <ClueMedia key={url} url={url} imageHeight={imageHeight} />
          ))}
        </div>
      </div>
      {children}
    </section>
  );
}

/** What was answered, shown on every phone for a few seconds once a clue closes. */
export function RevealCard({ category, label, answer, tone, headline, amount, children }: {
  category: string;
  label: string;
  answer: string;
  tone: 'ok' | 'bad' | 'quiet';
  headline: string;
  amount?: string;
  children?: React.ReactNode;
}) {
  const [setBox, box] = useElementSize<HTMLDivElement>();
  const size = fitClue(answer, box.w - 32, box.h - 24 - 32, [36, 32, 28, 26, 24, 22, 20, 18, 17, 16]);
  const tones = {
    ok: 'border-correct-bright bg-correct/25 text-correct-bright',
    bad: 'border-incorrect-bright bg-incorrect/25 text-incorrect-bright',
    quiet: 'border-studio-300 bg-studio-900/60 text-studio-200',
  };
  return (
    <section aria-label="Correct response" className="flex min-h-0 flex-1 flex-col bg-board-screen">
      <header className={captionLine}>
        <span className="min-w-0 truncate">{category}</span>
        <span className="shrink-0 text-gold-bright">{label}</span>
      </header>
      <p role="status" className={cn('mx-4 mt-3 flex shrink-0 items-center justify-center gap-2 border-2 px-3 py-2 font-display text-2xl uppercase leading-none tracking-[0.02em]', tones[tone])}>
        {tone === 'ok' && <CheckIcon className="size-6 shrink-0" aria-hidden />}
        {tone === 'bad' && <XIcon className="size-6 shrink-0" aria-hidden />}
        <span className="line-clamp-2 min-w-0 leading-[1.1] [overflow-wrap:anywhere]">{headline}</span>
        {amount && <span className="shrink-0">{amount}</span>}
      </p>
      <div ref={setBox} className="flex min-h-0 flex-1 overflow-y-auto">
        <div className={cn('m-auto w-full space-y-2 px-4 py-3 text-center', !box.w && 'opacity-0')}>
          <p className="font-ui text-[0.9375rem] font-semibold uppercase tracking-[0.16em] text-studio-200">Correct response</p>
          <p className="font-clue font-bold uppercase leading-[1.25] text-gold-bright text-shadow-hard text-balance [overflow-wrap:anywhere]" style={{ fontSize: size }}>
            {answer}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** The Daily Double splash, kept small enough to share a phone with a caption. */
export function DailyDoubleCard({ caption }: { caption: string }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden bg-studio-800 px-4 text-center">
      <div className="absolute -inset-[60%] animate-sunburst bg-sunburst" aria-hidden />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,transparent_25%,rgb(5_0_46/0.85)_100%)]" aria-hidden />
      <div className="relative space-y-3">
        <p className="animate-lamp font-display text-[clamp(3.25rem,19cqw,5.5rem)] uppercase leading-[0.98] tracking-[0.02em] text-gold-bright text-shadow-hard-lg">
          Daily
          <br />
          Double
        </p>
        <p role="status" className="font-ui text-xl font-bold uppercase leading-tight tracking-[0.12em] text-white text-shadow-hard [overflow-wrap:anywhere]">
          {caption}
        </p>
      </div>
    </div>
  );
}

/** Final Jeopardy: one player's response, wager and verdict, shown on every phone as the host reveals them. */
export function FinalRevealCard({ name, you, answer, wager, verdict, total }: {
  name: string;
  you: boolean;
  answer?: string;
  wager: number;
  verdict?: 'correct' | 'incorrect';
  total?: number;
}) {
  const [setBox, box] = useElementSize<HTMLDivElement>();
  const size = fitClue(answer ?? 'No response', box.w - 64, box.h - 40, [32, 28, 26, 24, 22, 20, 18, 17, 16]);
  return (
    <section aria-label={`${name}'s Final Jeopardy response`} className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto bg-board-screen px-4 py-4 text-center">
      <p className="flex max-w-full shrink-0 items-center gap-2">
        <span className="min-w-0 truncate font-display text-3xl uppercase leading-none tracking-[0.02em] text-gold-bright text-shadow-hard">{name}</span>
        {you && <Badge>You</Badge>}
      </p>
      <div ref={setBox} className="flex min-h-24 w-full flex-1 overflow-y-auto">
        <p
          className={cn(
            'm-auto w-full border-2 bg-grout/30 px-4 py-4 font-clue font-bold uppercase leading-[1.2] text-white text-shadow-hard text-balance [overflow-wrap:anywhere]',
            verdict === 'correct' ? 'border-correct-bright' : verdict === 'incorrect' ? 'border-incorrect-bright' : 'border-white',
            !answer && 'text-studio-300',
            !box.w && 'opacity-0',
          )}
          style={{ fontSize: size }}
        >
          {answer ?? 'No response'}
        </p>
      </div>
      <p className="flex shrink-0 items-baseline gap-2">
        <span className="font-ui text-base font-semibold uppercase tracking-[0.16em] text-studio-200">Wager</span>
        <span className="font-display text-3xl leading-none text-gold text-shadow-hard">{usd(wager)}</span>
      </p>
      {verdict && total !== undefined && (
        <p role="status" className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className={cn('flex items-center gap-1 font-ui text-xl font-bold uppercase tracking-[0.12em]', verdict === 'correct' ? 'text-correct-bright' : 'text-incorrect-bright')}>
            {verdict === 'correct' ? <CheckIcon className="size-5" aria-hidden /> : <XIcon className="size-5" aria-hidden />}
            {verdict === 'correct' ? 'Correct' : 'Incorrect'}
          </span>
          <span className="flex items-baseline gap-2">
            <span className="font-ui text-base font-semibold uppercase tracking-[0.16em] text-studio-200">Total</span>
            <span className="font-display text-3xl leading-none text-white text-shadow-hard">{usd(total)}</span>
          </span>
        </p>
      )}
    </section>
  );
}

/* ---------- The board ---------- */

const GAP = 3;
const headHeight = 'clamp(3.25rem, 17cqw, 4.75rem)';

/**
 * The real board on a phone: always the six columns and five rows of the show, so it matches the TV. Tiles fill the space
 * they are given up to a height that keeps them readable, and category names are condensed. Tapping a category name asks
 * for the full name. A tile can be tapped only by the player who is picking.
 */
export function PhoneBoard({ categories, picking, onPick, onCategory, className }: {
  categories: Category[];
  picking: boolean;
  onPick: (clueId: string) => void;
  onCategory: (categoryId: string) => void;
  className?: string;
}) {
  const [setBox, box] = useElementSize<HTMLDivElement>();
  const cols = Math.max(1, categories.length);
  const rows = Math.max(1, ...categories.map((c) => c.clues.length));
  const cellWidth = (box.w - GAP * (cols + 1)) / cols;
  const headPx = Math.min(76, Math.max(52, box.w * 0.17));
  return (
    <div ref={setBox} className={cn('min-h-0 overflow-y-auto [container-type:inline-size]', className)}>
      <div
        role="group"
        aria-label="Board"
        className="grid h-full min-h-[18rem] bg-grout"
        style={{
          gap: GAP,
          padding: GAP,
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `${headHeight} repeat(${rows}, minmax(2.75rem, 1fr))`,
          maxHeight: `calc(${headHeight} + ${rows * 28}cqw + ${GAP * (rows + 2)}px)`,
        }}
      >
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onCategory(c.id)}
            aria-haspopup="dialog"
            className="flex min-w-0 cursor-pointer items-center justify-center overflow-hidden bg-board-category px-0.5 text-center shadow-tile hover:brightness-125 active:brightness-150"
          >
            <span className="font-display uppercase leading-[1.1] tracking-[0.02em] text-white text-shadow-hard [overflow-wrap:anywhere]" style={{ fontSize: fitHeader(c.title, cellWidth, headPx) }}>
              {c.title}
            </span>
          </button>
        ))}
        {Array.from({ length: rows }, (_, row) =>
          categories.map((c) => {
            const clue = c.clues[row];
            if (!clue || clue.isCompleted) return <div key={`${c.id}-${row}`} className="bg-board-spent" />;
            const value = <span className="font-display text-[6cqw] leading-none tracking-[0.01em] text-gold text-shadow-hard">${clue.value}</span>;
            return picking ? (
              <button
                key={clue.id}
                type="button"
                onClick={() => onPick(clue.id)}
                aria-label={`${c.title}, ${usd(clue.value)}`}
                className="flex cursor-pointer items-center justify-center bg-board-cell shadow-[inset_0_0_0_2px_var(--color-gold-deep)] hover:brightness-125 active:brightness-150"
              >
                {value}
              </button>
            ) : (
              <div key={clue.id} className="flex items-center justify-center bg-board-cell shadow-tile">
                {value}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

/** Who picks next, as text. It turns gold on the phone of the player who picks. */
export function PickBar({ title, hint, mine, className }: { title: string; hint: string; mine: boolean; className?: string }) {
  return (
    <div className={cn('flex min-h-14 flex-col justify-center gap-0.5 px-4 py-2 text-center', mine ? 'bg-gold-bright text-gold-ink' : 'bg-studio-900 text-gold-bright shadow-[inset_0_-1px_0_var(--color-border)]', className)}>
      <p className="line-clamp-2 font-display text-2xl uppercase leading-none tracking-[0.02em] [overflow-wrap:anywhere]">{title}</p>
      <p className={cn('text-[0.9375rem] leading-snug', mine ? 'text-gold-ink' : 'text-muted-foreground')}>{hint}</p>
    </div>
  );
}

/* ---------- Standings ---------- */

/** The strip under the board when the host shows scores: the leaders, and a button for everyone. */
export function StandingsStrip({ players, meId, onAll, className }: { players: Player[]; meId: string; onAll: () => void; className?: string }) {
  const ranked = sortedByScore(players);
  const chips = players.length <= 4 ? ranked : ranked.slice(0, 3);
  return (
    <div aria-label="Scores" className={cn('flex min-h-14 items-stretch gap-1.5 bg-studio-900 p-1.5 shadow-[inset_0_1px_0_var(--color-border)] phone-landscape:min-h-0 phone-landscape:flex-col phone-landscape:overflow-y-auto', className)}>
      <ul className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-1.5 phone-landscape:flex-none phone-landscape:grid-cols-1">
        {chips.map((p) => (
          <li key={p.id} className={cn('flex min-w-0 flex-col justify-center rounded-sm bg-podium px-2 py-1', p.id === meId && 'shadow-[inset_0_0_0_2px_var(--color-gold-bright)]')}>
            <span className="truncate font-ui text-[0.9375rem] font-bold uppercase leading-tight tracking-[0.04em] text-studio-200">{p.name}</span>
            <span className={cn('font-display text-lg leading-tight', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
          </li>
        ))}
      </ul>
      {players.length > 4 && (
        <Button type="button" variant="outline" onClick={onAll} className="h-auto shrink-0 px-3 phone-landscape:h-11">
          All {players.length}
        </Button>
      )}
    </div>
  );
}

/** Everyone ranked. Ties share a rank, and every tied leader carries the flag. */
export function RankedList({ players, meId, flag = 'Leader', className }: { players: Player[]; meId: string; flag?: 'Leader' | 'Winner'; className?: string }) {
  const ranked = sortedByScore(players);
  const lead = ranked[0]?.score;
  return (
    <ol aria-label="Standings" className={cn('divide-y', className)}>
      {ranked.map((p) => (
        <li key={p.id} className={cn('flex min-h-11 items-center gap-3 px-4 py-1.5', p.id === meId && 'bg-studio-800 shadow-[inset_0_0_0_2px_var(--color-gold-bright)]')}>
          <span className="w-7 shrink-0 text-right font-display text-lg text-muted-foreground">{rankOf(players, p.id)}</span>
          <span className="min-w-0 flex-1 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">
            {p.name}
            {p.id === meId && <span className="ml-2 text-gold-bright">You</span>}
          </span>
          {p.score === lead && <Badge>{flag}</Badge>}
          <span className={cn('shrink-0 font-display text-lg', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}
