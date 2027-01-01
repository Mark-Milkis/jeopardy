import * as React from 'react';

import { cn } from '@/lib/utils';
import { usd as money, type TvPlayer } from '@/utils/game';
import { BoostMark } from './boosts';

/**
 * The audience board. TvFrame is a size container, so every type size inside is expressed in
 * cqh/cqw and the whole screen scales as one piece, from a 1280 laptop to a 4K TV.
 * In the app the board root takes the same role as TvFrame.
 *
 * Scores are not part of the default board. They appear in the ScoreStrip only when the host turns on
 * "Show scores on board", and the strip scales to any number of players.
 */
export function TvFrame({ className, children }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('relative aspect-video w-full overflow-hidden bg-grout font-display shadow-sheet [container-type:size]', className)}>
      {children}
    </div>
  );
}

/**
 * Picks the largest category-title size (in cqh of the header cell) whose wrapped lines still fit.
 * Anton capitals average about 0.48em. `ratio` is the header cell's width over its height.
 */
export function fitCategory(title: string, ratio = 1.65) {
  const width = ratio * 100 * 0.86;
  const height = 100 * 0.86;
  const words = title.toUpperCase().split(/\s+/);
  for (const size of [40, 36, 32, 28, 25, 22, 19, 16, 14]) {
    const perLine = Math.floor(width / (size * 0.56));
    if (words.some((w) => w.length > perLine)) continue;
    let lines = 1;
    let used = 0;
    for (const w of words) {
      const next = used === 0 ? w.length : used + 1 + w.length;
      if (next > perLine) {
        lines += 1;
        used = w.length;
      } else used = next;
    }
    if (lines * size * 1.1 <= height) return size;
  }
  return 12;
}

export type BoardCategory = { id: string; title: string; clues: { id: string; value: number; done: boolean }[] };

/** `reserve` is the height (in frame cqh) taken by the control bar and score strip, which shrinks the header cells. */
export function BoardGrid({ categories, reserve = 0 }: { categories: BoardCategory[]; reserve?: number }) {
  const rows = Math.max(1, ...categories.map((c) => c.clues.length));
  const cols = Math.max(1, categories.length);
  const gap = 0.7;
  const headH = ((100 - reserve - gap * (rows + 2)) / (1.3 + rows)) * 1.3;
  const headW = ((100 * 16) / 9 - gap * (cols + 1)) / cols;
  const ratio = headW / headH;
  return (
    <div className="grid h-full gap-[0.7cqh] bg-grout p-[0.7cqh]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `1.3fr repeat(${rows}, 1fr)` }}>
      {categories.map((c) => (
        <div key={c.id} className="overflow-hidden bg-board-category shadow-tile [container-type:size]">
          <div className="flex h-full items-center justify-center px-[5cqw] text-center">
            <span
              className="uppercase leading-[1.1] tracking-[0.02em] text-white text-shadow-hard [overflow-wrap:anywhere]"
              style={{ fontSize: `${fitCategory(c.title, ratio)}cqh` }}
            >
              {c.title}
            </span>
          </div>
        </div>
      ))}
      {Array.from({ length: rows }, (_, row) =>
        categories.map((c) => {
          const clue = c.clues[row];
          if (!clue) return <div key={`${c.id}-${row}`} className="bg-board-spent" />;
          return (
            <div key={clue.id} className={cn('overflow-hidden shadow-tile [container-type:size]', clue.done ? 'bg-board-spent' : 'bg-board-cell')}>
              {!clue.done && (
                <div className="flex h-full items-center justify-center text-center">
                  <span className="leading-none tracking-[0.01em] text-gold text-shadow-hard text-[min(46cqh,30cqw)]">${clue.value}</span>
                </div>
              )}
            </div>
          );
        }),
      )}
    </div>
  );
}

/* ---------- Scores and control (both optional on the board) ---------- */

/** Thin bar under the board: who picks next. Text, not colour alone. */
export function ControlBar({ name }: { name: React.ReactNode }) {
  return (
    <div className="flex h-[6cqh] items-center justify-center gap-[1.4cqw] bg-studio-900 font-ui text-[3.2cqh] font-bold uppercase leading-none tracking-[0.14em] text-white shadow-[inset_0_0.5cqh_0_var(--color-gold-bright)]">
      <span className="text-gold-bright">In control</span>
      <span className="min-w-0 truncate">{name}</span>
    </div>
  );
}

const MAX_TILES = 32;

/** Rows and height for the strip. More players means more rows; the board keeps at least two thirds of the screen up to 24 players. */
export function stripLayout(count: number) {
  const shown = Math.min(count, MAX_TILES);
  const rows = Math.min(4, Math.max(1, Math.ceil(shown / 6)));
  return { shown, rows, perRow: Math.ceil(shown / rows), height: [18, 22, 28, 32][rows - 1] };
}

export function ScoreStrip({
  players,
  controlId,
  answeringId,
  attemptedIds = [],
}: {
  players: TvPlayer[];
  controlId?: string | null;
  answeringId?: string | null;
  attemptedIds?: string[];
}) {
  const { shown, rows, perRow, height } = stripLayout(players.length);
  const overflow = players.length > MAX_TILES;
  const list = overflow ? players.slice(0, MAX_TILES - 1) : players.slice(0, shown);
  const stacked = rows === 1;
  return (
    <ul
      aria-label="Scores"
      className="grid gap-[0.7cqh] bg-grout px-[0.7cqh] pb-[0.7cqh]"
      style={{ height: `${height}cqh`, gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
    >
      {list.map((p) => {
        const answering = p.id === answeringId;
        const control = p.id === controlId;
        const out = attemptedIds.includes(p.id);
        return (
          <li
            key={p.id}
            className={cn(
              'relative min-w-0 shadow-tile [container-type:size]',
              answering ? 'bg-gold-bright' : 'bg-podium',
              !answering && control && 'shadow-[inset_0_0_0_0.7cqh_var(--color-gold-bright)]',
              out && 'opacity-55',
            )}
          >
            {stacked ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-[5cqh] px-[5cqw]">
                <span
                  className={cn(
                    'line-clamp-2 max-w-full text-center font-ui text-[min(21cqh,8cqw)] font-bold uppercase leading-[1.05] tracking-[0.06em] [overflow-wrap:anywhere]',
                    answering ? 'text-gold-ink' : control ? 'text-gold-bright' : 'text-studio-200',
                  )}
                >
                  {p.boosts && <BoostMark />} {p.name}
                </span>
                <span className={cn('shrink-0 text-[min(40cqh,17cqw)] leading-none', answering ? 'text-gold-ink' : p.score < 0 ? 'text-incorrect-bright text-shadow-hard' : 'text-white text-shadow-hard')}>
                  {money(p.score)}
                </span>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-between gap-[3cqw] px-[4cqw]">
                <span
                  className={cn(
                    'line-clamp-2 min-w-0 text-left font-ui text-[min(30cqh,8cqw)] font-bold uppercase leading-[1.05] tracking-[0.04em] [overflow-wrap:anywhere]',
                    answering ? 'text-gold-ink' : control ? 'text-gold-bright' : 'text-studio-200',
                  )}
                >
                  {p.boosts && <BoostMark />} {p.name}
                </span>
                <span className={cn('shrink-0 text-[min(40cqh,14cqw)] leading-none', answering ? 'text-gold-ink' : p.score < 0 ? 'text-incorrect-bright text-shadow-hard' : 'text-white text-shadow-hard')}>
                  {money(p.score)}
                </span>
              </div>
            )}
          </li>
        );
      })}
      {overflow && (
        <li className="grid place-items-center bg-studio-900 font-ui text-[min(30cqh,9cqw)] font-bold uppercase leading-none tracking-[0.06em] text-studio-200 [container-type:size]">
          +{players.length - (MAX_TILES - 1)} more
        </li>
      )}
    </ul>
  );
}

/* ---------- Screens ---------- */

const isAudio = (url: string) => /\.(mp3|wav|m4a|ogg)(\?|#|$)/i.test(url);

/** One clue attachment. A file that fails to load becomes a labelled notice instead of a broken box. */
export function MediaItem({ url }: { url: string }) {
  const [failed, setFailed] = React.useState(false);
  const audio = isAudio(url);
  if (failed) {
    return (
      <div role="status" className="border-[0.5cqh] border-incorrect-bright bg-grout/40 px-[3cqw] py-[1.6cqh] font-ui text-[3.4cqh] font-bold uppercase tracking-[0.12em] text-incorrect-bright">
        {audio ? 'Audio unavailable' : 'Image unavailable'}
      </div>
    );
  }
  return audio ? (
    <audio controls src={url} onError={() => setFailed(true)} className="w-[50cqw] max-w-full" />
  ) : (
    <img src={url} alt="Clue media" onError={() => setFailed(true)} className="max-h-[34cqh] max-w-[70cqw] border-[0.5cqh] border-white object-contain shadow-[0_1cqh_0_#020202]" />
  );
}

export function ClueScreen({
  category,
  label,
  text = '',
  media,
  answering,
}: {
  category: string;
  label: string;
  text?: string;
  media?: string[];
  answering?: React.ReactNode;
}) {
  const hasMedia = !!media?.length;
  const size = hasMedia
    ? text.length <= 110
      ? 'text-[5.6cqh]'
      : 'text-[4.6cqh]'
    : text.length <= 60
      ? 'text-[8.2cqh]'
      : text.length <= 110
        ? 'text-[7cqh]'
        : text.length <= 170
          ? 'text-[6cqh]'
          : 'text-[5cqh]';
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-board-screen px-[7cqw] text-center">
      <div className="absolute inset-x-[4cqw] top-[4.5cqh] flex justify-center gap-[1.2em] font-ui text-[3.8cqh] font-semibold uppercase tracking-[0.14em] text-studio-200 text-shadow-hard">
        <span className="truncate">{category}</span>
        <span className="shrink-0 text-gold-bright">{label}</span>
      </div>
      <p className={cn(size, 'max-w-[86cqw] font-clue font-bold uppercase leading-[1.3] tracking-[0.015em] text-white text-shadow-hard text-balance [overflow-wrap:anywhere]')}>{text}</p>
      {hasMedia && (
        <div className="mt-[3cqh] flex max-w-[86cqw] flex-col items-center gap-[2cqh]">
          {media.map((url) => (
            <MediaItem key={url} url={url} />
          ))}
        </div>
      )}
      {answering && (
        <div className="absolute inset-x-0 bottom-0 flex h-[11cqh] items-center justify-center gap-[1.6cqw] bg-gold-bright px-[4cqw] text-gold-ink">
          <span className="min-w-0 truncate text-[7cqh] uppercase leading-none">{answering}</span>
          <span className="shrink-0 font-ui text-[3.4cqh] font-bold uppercase tracking-[0.14em]">answering</span>
        </div>
      )}
    </div>
  );
}

export function DailyDoubleScreen({ caption }: { caption?: string }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-studio-800">
      <div className="absolute -inset-[60%] animate-sunburst bg-sunburst" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,transparent_25%,rgb(5_0_46/0.85)_100%)]" />
      <div className="relative text-center">
        <div className="animate-lamp text-[21cqh] uppercase leading-[0.98] tracking-[0.02em] text-gold-bright text-shadow-hard-lg">
          Daily
          <br />
          Double
        </div>
        {caption && <p className="mt-[3cqh] font-ui text-[4.6cqh] font-bold uppercase tracking-[0.14em] text-white text-shadow-hard">{caption}</p>}
      </div>
    </div>
  );
}

export function FinalCategoryScreen({ category, note }: { category: string; note?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqh] bg-board-screen px-[6cqw] text-center">
      <span className="font-ui text-[3.6cqh] font-semibold uppercase tracking-[0.18em] text-studio-200 text-shadow-hard">Final Jeopardy</span>
      <p className="max-w-[88cqw] text-[11cqh] uppercase leading-[1.05] tracking-[0.03em] text-white text-shadow-hard-lg text-balance">{category}</p>
      {note && <p className="font-ui text-[3.6cqh] font-semibold uppercase tracking-[0.14em] text-gold-bright text-shadow-hard">{note}</p>}
    </div>
  );
}

export function FinalRevealScreen({
  name,
  answer,
  wager,
  verdict,
  total,
  correctResponse,
}: {
  name: string;
  answer?: string;
  wager: number;
  verdict?: 'correct' | 'incorrect';
  total?: number;
  correctResponse?: string;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-board-screen px-[6cqw] text-center">
      <span className="mb-[3cqh] max-w-[88cqw] truncate font-ui text-[7cqh] font-bold uppercase leading-none tracking-[0.1em] text-gold-bright text-shadow-hard">{name}</span>
      <p
        className={cn(
          'max-w-[84cqw] border-[0.5cqh] bg-grout/30 px-[4cqw] py-[4cqh] font-clue text-[7cqh] font-bold uppercase leading-[1.2] text-white text-shadow-hard text-balance [overflow-wrap:anywhere]',
          verdict === 'correct' ? 'border-correct-bright' : verdict === 'incorrect' ? 'border-incorrect-bright' : 'border-white',
          !answer && 'text-studio-300',
        )}
      >
        {answer ?? 'No response'}
      </p>
      <div className="mt-[4cqh] flex items-baseline gap-[1.5cqw]">
        <span className="font-ui text-[3.6cqh] font-semibold uppercase tracking-[0.18em] text-studio-200 text-shadow-hard">Wager</span>
        <span className="text-[9cqh] leading-none text-gold text-shadow-hard">{money(wager)}</span>
      </div>
      {verdict && total !== undefined && (
        <div className="mt-[3cqh] flex items-baseline gap-[2cqw]">
          <span className={cn('font-ui text-[4.6cqh] font-bold uppercase tracking-[0.14em]', verdict === 'correct' ? 'text-correct-bright' : 'text-incorrect-bright')}>
            {verdict === 'correct' ? 'Correct' : 'Incorrect'}
          </span>
          <span className="font-ui text-[3.6cqh] font-semibold uppercase tracking-[0.18em] text-studio-200 text-shadow-hard">Total</span>
          <span className="text-[9cqh] leading-none text-white text-shadow-hard">{money(total)}</span>
        </div>
      )}
      {verdict && correctResponse && (
        <p className="mt-[3cqh] max-w-[84cqw] font-clue text-[4.2cqh] font-bold uppercase leading-[1.25] text-gold-bright text-shadow-hard text-balance [overflow-wrap:anywhere]">
          <span className="mr-[1.2cqw] font-ui text-[3.2cqh] font-semibold tracking-[0.16em] text-studio-200">Correct response</span>
          {correctResponse}
        </p>
      )}
    </div>
  );
}

/**
 * Standings for any number of players. Up to five fit as cards; more become a ranked list that
 * adds a column at 17 players. Every row sizes itself from its own container.
 */
export function StandingsScreen({
  title,
  subtitle,
  players,
  flag,
}: {
  title: string;
  subtitle?: string;
  players: TvPlayer[];
  flag: 'Winner' | 'Leader';
}) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const lead = ranked[0]?.score;
  const cards = ranked.length <= 5;
  const cols = ranked.length > 16 ? 3 : 2;
  const rows = Math.ceil(ranked.length / cols);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-board-screen px-[5cqw] py-[4cqh] text-center">
      <h3 className={cn('uppercase leading-[1.05] tracking-[0.03em] text-gold-bright text-shadow-hard-lg', cards ? 'mb-[6cqh] text-[10cqh]' : 'mb-[2.5cqh] text-[8.5cqh]')}>{title}</h3>
      {subtitle && !cards && <p className="mb-[2.5cqh] font-ui text-[3.4cqh] font-semibold uppercase tracking-[0.14em] text-studio-200 text-shadow-hard">{subtitle}</p>}
      {cards ? (
        <div className="flex w-full max-w-[90cqw] gap-[2cqw]">
          {ranked.map((p) => (
            <div
              key={p.id}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center gap-[1.6cqh] bg-podium px-[1.5cqw] py-[4cqh] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),0_0.6cqh_0_#020202]',
                p.score === lead && 'shadow-[inset_0_0_0_0.8cqh_var(--color-gold-bright),0_0.6cqh_0_#020202]',
              )}
            >
              {p.score === lead && <span className="bg-gold-bright px-[1.2cqw] font-ui text-[3cqh] font-bold uppercase tracking-[0.18em] text-gold-ink">{flag}</span>}
              <span className="line-clamp-2 max-w-full font-ui text-[4.6cqh] font-bold uppercase leading-[1.1] tracking-[0.06em] text-white [overflow-wrap:anywhere]">{p.boosts && <BoostMark />} {p.name}</span>
              <span className={cn('text-[9cqh] leading-none text-shadow-hard', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{money(p.score)}</span>
            </div>
          ))}
        </div>
      ) : (
        <ol
          className="grid min-h-0 w-full max-w-[94cqw] flex-1 grid-flow-col gap-x-[1.6cqw] gap-y-[0.8cqh]"
          style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {ranked.map((p) => (
            <li
              key={p.id}
              className={cn(
                'flex min-w-0 items-center gap-[2.4cqw] bg-podium px-[2.4cqw] text-left [container-type:size]',
                p.score === lead && 'shadow-[inset_0_0_0_0.5cqh_var(--color-gold-bright)]',
              )}
            >
              <span className="w-[8cqw] shrink-0 text-right text-[48cqh] leading-none text-studio-300">{ranked.filter((q) => q.score > p.score).length + 1}</span>
              <span className="line-clamp-2 min-w-0 flex-1 font-ui text-[34cqh] font-bold uppercase leading-[1.05] tracking-[0.03em] text-white [overflow-wrap:anywhere]">{p.boosts && <BoostMark />} {p.name}</span>
              <span className="flex shrink-0 flex-col items-end gap-[3cqh]">
                <span className={cn('text-[48cqh] leading-none text-shadow-hard', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{money(p.score)}</span>
                {p.score === lead && <span className="bg-gold-bright px-[1.2cqw] font-ui text-[20cqh] font-bold uppercase leading-[1.5] tracking-[0.12em] text-gold-ink">{flag}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Round break with no scores. Used when "Show scores on board" is off. */
export function RoundBreakScreen({ title, next }: { title: string; next: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqh] bg-board-screen px-[6cqw] text-center">
      <h3 className="text-[12cqh] uppercase leading-[1.05] tracking-[0.03em] text-gold-bright text-shadow-hard-lg">{title}</h3>
      <p className="font-ui text-[4.4cqh] font-semibold uppercase tracking-[0.18em] text-studio-200 text-shadow-hard">{next}</p>
    </div>
  );
}
