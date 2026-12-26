import * as React from 'react';
import { CheckIcon, FlagIcon, MenuIcon, WifiIcon, WifiOffIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { playerById, usd, type Game } from '@/game/engine';
import { useGame } from '@/game/store';

export const roundTitle = (g: Game) =>
  g.phase === 'GAME_OVER' ? 'Game over' : g.round === 'JEOPARDY' ? 'Jeopardy!' : g.round === 'DOUBLE_JEOPARDY' ? 'Double Jeopardy!' : 'Final Jeopardy!';

export function HostBar({ onMenu }: { onMenu: () => void }) {
  const { game: g } = useGame();
  const total = g.players.length;
  const online = g.players.filter((p) => p.connected).length;
  const all = online === total;
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-studio-900 pl-4 pr-1">
      <div className="min-w-0">
        <h1 className="truncate font-ui text-lg font-bold uppercase leading-none tracking-[0.06em]">{roundTitle(g)}</h1>
        <p className={cn('mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-none', all ? 'text-ok' : 'text-warn')}>
          {all ? <WifiIcon className="size-3.5" aria-hidden /> : <WifiOffIcon className="size-3.5" aria-hidden />}
          {all ? `${total} ${total === 1 ? 'player' : 'players'} connected` : `${online} of ${total} connected`}
        </p>
      </div>
      <Button variant="ghost" size="icon" aria-label="Game menu and settings" onClick={onMenu}>
        <MenuIcon />
      </Button>
    </header>
  );
}

/**
 * Scores on the host. Up to four players show as chips; any more collapse into one summary bar,
 * so the strip never grows or scrolls sideways, and the full list opens in the Scores sheet.
 */
export function HostScores({ onOpen }: { onOpen: () => void }) {
  const { game: g } = useGame();
  const n = g.players.length;
  const answeringId = g.phase === 'CLUE' ? g.activePlayerId : g.phase === 'DAILY_DOUBLE' && g.dd.step !== 'select' ? g.dd.playerId : null;
  const answering = playerById(g, answeringId);
  const control = playerById(g, g.controlId);

  if (n <= 4) {
    return (
      <ul className="flex shrink-0 gap-2 border-b bg-studio-950 px-3 py-2" aria-label="Scores">
        {g.players.map((p) => {
          const isAnswering = p.id === answeringId;
          const isControl = p.id === g.controlId;
          return (
            <li key={p.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpen}
                aria-label={`${p.name}, ${usd(p.score)}${isControl ? ', in control' : ''}${isAnswering ? ', answering' : ''}. Open scores`}
                className={cn(
                  'flex h-14 w-full cursor-pointer flex-col items-start justify-center rounded-md border-2 px-2.5 text-left transition-colors',
                  isAnswering ? 'border-primary bg-primary text-primary-foreground' : cn('bg-studio-800 hover:bg-studio-700', isControl ? 'border-primary' : 'border-transparent'),
                )}
              >
                <span className={cn('flex w-full items-center gap-1 font-ui text-[0.9375rem] font-semibold uppercase leading-none tracking-[0.04em]', isAnswering ? 'text-gold-ink' : 'text-studio-200')}>
                  {isControl && <FlagIcon className="size-3.5 shrink-0" aria-hidden />}
                  <span className="truncate">{p.name}</span>
                </span>
                <span className={cn('mt-1 font-display text-xl leading-none', isAnswering ? 'text-gold-ink' : p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2 border-b bg-studio-950 px-3 py-2">
      <p
        className={cn(
          'flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border-2 px-3 font-ui text-base font-bold uppercase tracking-[0.04em]',
          answering ? 'border-primary bg-primary text-primary-foreground' : control ? 'border-primary text-foreground' : 'border-transparent bg-studio-800 text-muted-foreground',
        )}
        title={answering?.name ?? control?.name}
      >
        {answering ? (
          <>
            <span className="shrink-0 text-[0.8125rem] tracking-[0.1em]">Answering</span>
            <span className="truncate">{answering.name}</span>
          </>
        ) : control ? (
          <>
            <FlagIcon className="size-4 shrink-0 text-gold-bright" aria-hidden />
            <span className="shrink-0 text-[0.8125rem] tracking-[0.1em] text-muted-foreground">Control</span>
            <span className="truncate">{control.name}</span>
          </>
        ) : (
          <span className="truncate normal-case tracking-normal">No one has control yet</span>
        )}
      </p>
      <Button variant="outline" onClick={onOpen} aria-label={`Scores for all ${n} players`}>
        Scores · {n}
      </Button>
    </div>
  );
}

export function Body({ children, className }: React.ComponentProps<'div'>) {
  return <div className={cn('min-h-0 flex-1 space-y-3 overflow-y-auto p-3', className)}>{children}</div>;
}

export function ActionBar({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <footer className="shrink-0 space-y-2 border-t bg-studio-900 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-0.5rem_1rem_rgb(2_2_2/0.35)]">
      {note && <p className="px-1 text-[0.9375rem] leading-snug text-muted-foreground">{note}</p>}
      {children}
    </footer>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-md border border-ok/50 bg-ok/10 px-3 py-2 text-[0.9375rem] leading-snug text-foreground">
      {children}
    </p>
  );
}

export function ClueCard({ category, value, text, answer, media, tag }: { category: string; value?: string; text: string; answer?: string; media?: string; tag?: React.ReactNode }) {
  return (
    <article className="rounded-md border bg-studio-900 p-4">
      <p className="flex items-baseline justify-between gap-3 font-ui text-base font-semibold uppercase tracking-[0.06em] text-studio-200">
        <span className="min-w-0 truncate">{category}</span>
        {value && <span className="shrink-0 font-display text-xl tracking-normal text-gold-bright">{value}</span>}
      </p>
      {tag && <div className="mt-2">{tag}</div>}
      <p className="mt-3 font-clue text-xl font-bold uppercase leading-snug tracking-[0.01em] text-balance [overflow-wrap:anywhere]">{text}</p>
      {media && <p className="mt-3 rounded-sm border border-media/60 bg-media/15 px-2 py-1 font-ui text-[0.9375rem] font-semibold uppercase tracking-[0.08em] text-media">{media}</p>}
      {answer && (
        <p className="mt-4 border-t pt-3">
          <span className="block font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">Response · host only</span>
          <span className="mt-0.5 block font-clue text-lg font-bold text-gold-bright">{answer}</span>
        </p>
      )}
    </article>
  );
}

const steps = ['Wagers', 'Clue', 'Reveal', 'Finish'] as const;

/** Final Jeopardy progress. 0 to 3 is the current step; 4 means all four are done. */
export function FinalStepper({ step }: { step: 0 | 1 | 2 | 3 | 4 }) {
  return (
    <ol className="flex shrink-0 border-b bg-studio-950 px-3 py-2.5" aria-label="Final Jeopardy progress">
      {steps.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'grid size-7 place-items-center rounded-full border-2 font-ui text-base font-bold leading-none',
                done && 'border-correct bg-correct text-white',
                current && 'border-primary bg-primary text-primary-foreground',
                !done && !current && 'border-input text-muted-foreground',
              )}
            >
              {done ? <CheckIcon className="size-4" aria-label="Done" /> : i + 1}
            </span>
            <span className={cn('font-ui text-[0.8125rem] font-semibold uppercase tracking-[0.08em]', current ? 'text-gold-bright' : 'text-muted-foreground')}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export const secs = (ms: number) => `${(ms / 1000).toFixed(3)} s`;
