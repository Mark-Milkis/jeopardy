import * as React from 'react';
import { Link } from 'react-router-dom';
import { CheckIcon, ExternalLinkIcon, FlagIcon, LibraryIcon, LockIcon, MenuIcon, QrCodeIcon, UsersIcon, WifiIcon, WifiOffIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { BoostMark } from '@/components/jeopardy/boosts';
import { cn } from '@/lib/utils';
import { useGame, useLibraryRoot } from '@/services/gameService';
import { GamePhase } from '@/types';
import type { GameState } from '@/types';
import { outIds, playerById, roundName, usd } from '@/utils/game';

export const hostTitle = (g: GameState) => (g.phase === GamePhase.GAME_OVER ? 'Game over' : g.categories.length === 0 ? 'New game' : roundName(g.round));

export function HostBar({ onMenu, onInvite, onPlayers, wide }: { onMenu: () => void; onInvite: () => void; onPlayers?: () => void; wide?: boolean }) {
  const { gameState: g, isConnected } = useGame();
  const root = useLibraryRoot();
  const total = g.players.length;
  const online = g.players.filter((p) => p.isConnected !== false).length;
  const all = online === total;
  const ok = isConnected && all;
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-studio-900 pl-4 pr-1">
      <div className="min-w-0">
        <h1 className="truncate font-ui text-lg font-bold uppercase leading-none tracking-[0.06em]">{hostTitle(g)}</h1>
        <p className={cn('mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-tight', ok ? 'text-ok' : 'text-warn')} role="status">
          {ok ? <WifiIcon className="size-3.5" aria-hidden /> : <WifiOffIcon className="size-3.5" aria-hidden />}
          <span className="truncate">{!isConnected ? 'Reconnecting to the server' : all ? `${total} ${total === 1 ? 'player' : 'players'} connected` : `${online} of ${total} connected`}</span>
        </p>
      </div>
      <div className="flex items-center gap-1">
        {wide && (
          <>
            <Button asChild variant="ghost">
              <Link to={`${root}/seasons`}>
                <LibraryIcon /> Browse games
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <a href={`#/board/${g.gameId}`} target="_blank" rel="noreferrer">
                Audience board <ExternalLinkIcon />
              </a>
            </Button>
          </>
        )}
        {onPlayers && <Button variant="ghost" size="icon" aria-label="Manage players" onClick={onPlayers}><UsersIcon /></Button>}
        <Button variant="outline" className="gap-1.5 px-2" onClick={onInvite} aria-label={`Invite to game ${g.gameId}`}>
          {g.locked ? <LockIcon /> : <QrCodeIcon />} <span className="max-[360px]:sr-only">Invite</span>
          <span className="font-display text-xl font-normal text-gold-bright">{g.gameId}</span>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Game menu and settings" onClick={onMenu}>
          <MenuIcon />
        </Button>
      </div>
    </header>
  );
}

/** Who is answering, who is in control and who is out of the open clue, for the phone strip and the large-screen panel. */
export function useSpotlight() {
  const { gameState: g } = useGame();
  const ddActive = g.phase === GamePhase.DAILY_DOUBLE && !!g.dailyDoublePlayerId;
  const answeringId = g.phase === GamePhase.CLUE ? g.activePlayerId : ddActive ? g.dailyDoublePlayerId : null;
  return { answeringId, controlId: g.controlPlayerId ?? null, out: outIds(g) };
}

const nameCls = 'font-ui font-semibold uppercase leading-none tracking-[0.04em]';

/** The word that goes with the dimming, so "out of this clue" never relies on opacity alone. */
function OutTag({ className }: { className?: string }) {
  return <span className={cn('shrink-0 font-ui text-[0.8125rem] font-bold uppercase leading-none tracking-[0.08em] text-incorrect-bright', className)}>Out</span>;
}

/**
 * Scores on the phone. Up to four players show as chips; any more collapse into one summary bar,
 * so the strip never grows or scrolls sideways, and the full list opens in the Scores sheet.
 */
export function HostScores({ onOpen }: { onOpen: () => void }) {
  const { gameState: g } = useGame();
  const { answeringId, controlId, out } = useSpotlight();
  const n = g.players.length;
  const answering = playerById(g, answeringId);
  const control = playerById(g, controlId);

  if (n === 0) {
    return (
      <div className="flex shrink-0 items-center gap-2 border-b bg-studio-950 px-3 py-2">
        <p className="flex h-11 min-w-0 flex-1 items-center px-1 text-[0.9375rem] text-muted-foreground">No players yet. Share the code or add players here.</p>
        <Button variant="outline" onClick={onOpen}>
          Add players
        </Button>
      </div>
    );
  }

  if (n <= 4) {
    return (
      <ul className="flex shrink-0 gap-2 border-b bg-studio-950 px-3 py-2" aria-label="Scores">
        {g.players.map((p) => {
          const isAnswering = p.id === answeringId;
          const isControl = p.id === controlId;
          const isOut = out.includes(p.id);
          return (
            <li key={p.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpen}
                aria-label={`${p.name}, ${usd(p.score)}${p.boosts ? ', boosted' : ''}${isControl ? ', in control' : ''}${isAnswering ? ', answering' : ''}${isOut ? ', out of this clue' : ''}. Open scores`}
                className={cn(
                  'flex h-14 w-full cursor-pointer flex-col items-start justify-center rounded-md border-2 px-2.5 text-left transition-colors',
                  isAnswering ? 'border-primary bg-primary text-primary-foreground' : isOut ? 'border-transparent bg-studio-900 hover:bg-studio-800' : cn('bg-studio-800 hover:bg-studio-700', isControl ? 'border-primary' : 'border-transparent'),
                  p.isConnected === false && !isAnswering && !isOut && 'opacity-60',
                )}
              >
                <span className={cn('flex w-full items-center gap-1 text-[0.9375rem]', nameCls, isAnswering ? 'text-gold-ink' : isOut ? 'text-muted-foreground' : 'text-studio-200')}>
                  {isControl && <FlagIcon className="size-3.5 shrink-0" aria-hidden />}
                  {p.boosts && <BoostMark />}
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="mt-1 flex w-full items-baseline justify-between gap-1">
                  <span className={cn('font-display text-xl leading-none', isAnswering ? 'text-gold-ink' : p.score < 0 ? 'text-incorrect-bright' : isOut ? 'text-muted-foreground' : 'text-white')}>{usd(p.score)}</span>
                  {isOut && <OutTag />}
                </span>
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
            {answering.boosts && <BoostMark />}
            <span className="truncate">{answering.name}</span>
          </>
        ) : control ? (
          <>
            <FlagIcon className="size-4 shrink-0 text-gold-bright" aria-hidden />
            <span className="shrink-0 text-[0.8125rem] tracking-[0.1em] text-muted-foreground">Control</span>
            {control.boosts && <BoostMark />}
            <span className="truncate">{control.name}</span>
          </>
        ) : (
          <span className="truncate normal-case tracking-normal">{n} players</span>
        )}
      </p>
      <Button variant="outline" onClick={onOpen} aria-label={`Scores for all ${n} players`}>
        Scores · {n}
      </Button>
    </div>
  );
}

/** Scores on a large screen: every player at once in a scrolling two-column list beside the board. */
export function ScoresPanel({ onManage }: { onManage: () => void }) {
  const { gameState: g } = useGame();
  const { answeringId, controlId, out } = useSpotlight();
  const n = g.players.length;
  return (
    <section aria-label="Scores" className="flex max-h-[42%] min-h-0 shrink-0 flex-col border-b bg-studio-950">
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-1 pt-2">
        <h2 className="font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Scores · {n}</h2>
        <Button variant="outline" size="sm" onClick={onManage}>
          <UsersIcon className="size-4" /> Manage players
        </Button>
      </div>
      {n === 0 ? (
        <p className="px-3 pb-3 text-[0.9375rem] leading-snug text-muted-foreground">No players yet. Share the game code or add players under Manage players.</p>
      ) : (
        <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-1.5 overflow-y-auto px-3 pb-3">
          {g.players.map((p) => {
            const isAnswering = p.id === answeringId;
            const isControl = p.id === controlId;
            const isOut = out.includes(p.id);
            return (
              <li
                key={p.id}
                className={cn(
                  'flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-md border-2 px-2.5 py-1',
                  isAnswering ? 'border-primary bg-primary text-primary-foreground' : isOut ? 'border-transparent bg-studio-900' : cn('bg-studio-800', isControl ? 'border-primary' : 'border-transparent'),
                  p.isConnected === false && !isAnswering && !isOut && 'opacity-60',
                )}
              >
                <span className={cn('flex min-w-0 items-center gap-1 text-[0.9375rem]', nameCls, isAnswering ? 'text-gold-ink' : isOut ? 'text-muted-foreground' : 'text-studio-200')} title={p.name}>
                  {isControl && <FlagIcon className="size-3.5 shrink-0" aria-label="In control" />}
                  {p.boosts && <BoostMark />}
                  <span className="line-clamp-2 leading-tight [overflow-wrap:anywhere]">{p.name}</span>
                </span>
                <span className="flex shrink-0 items-baseline gap-1.5">
                  {isOut && <OutTag />}
                  <span className={cn('font-display text-lg leading-none', isAnswering ? 'text-gold-ink' : p.score < 0 ? 'text-incorrect-bright' : isOut ? 'text-muted-foreground' : 'text-white')}>{usd(p.score)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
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

export function Notice({ children, tone = 'info', onDismiss }: { children: React.ReactNode; tone?: 'info' | 'error'; onDismiss?: () => void }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-[0.9375rem] leading-snug text-foreground',
        tone === 'error' ? 'border-bad/60 bg-incorrect/20' : 'border-ok/50 bg-ok/10',
      )}
    >
      <span className="min-w-0">{children}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="shrink-0 cursor-pointer font-ui text-base font-bold uppercase tracking-[0.06em] underline underline-offset-4">
          Dismiss
        </button>
      )}
    </p>
  );
}

const isAudio = (url: string) => /\.(mp3|wav|m4a|ogg)(\?|#|$)/i.test(url);

function HostMediaItem({ url }: { url: string }) {
  const [failed, setFailed] = React.useState(false);
  const audio = isAudio(url);
  if (failed) {
    return (
      <p role="status" className="rounded-sm border border-bad/60 bg-incorrect/20 px-2 py-1 font-ui text-[0.9375rem] font-semibold uppercase tracking-[0.06em] text-bad">
        {audio ? 'Audio unavailable' : 'Image unavailable'}
      </p>
    );
  }
  return audio ? <audio controls src={url} onError={() => setFailed(true)} className="w-full" /> : <img src={url} alt="Clue media" onError={() => setFailed(true)} className="max-h-48 max-w-full rounded-sm border" />;
}

export function ClueCard({
  category,
  value,
  text,
  answer,
  media,
  tag,
}: {
  category: string;
  value?: string;
  text: string;
  answer?: string;
  media?: string[];
  tag?: React.ReactNode;
}) {
  return (
    <article className="rounded-md border bg-studio-900 p-4">
      <p className="flex items-baseline justify-between gap-3 font-ui text-base font-semibold uppercase tracking-[0.06em] text-studio-200">
        <span className="min-w-0 truncate">{category}</span>
        {value && <span className="shrink-0 font-display text-xl tracking-normal text-gold-bright">{value}</span>}
      </p>
      {tag && <div className="mt-2">{tag}</div>}
      <p className="mt-3 font-clue text-xl font-bold uppercase leading-snug tracking-[0.01em] text-balance [overflow-wrap:anywhere]">{text}</p>
      {answer && (
        <p className="mt-4 border-t pt-3">
          <span className="block font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">Response · host only</span>
          <span className="mt-0.5 block font-clue text-lg font-bold text-gold-bright [overflow-wrap:anywhere]">{answer}</span>
        </p>
      )}
      {media && media.length > 0 && (
        <div className="mt-4 space-y-2">
          {media.map((url) => (
            <HostMediaItem key={url} url={url} />
          ))}
        </div>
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

export const secs = (s: number) => `${s.toFixed(3)} s`;

/** A player's name where space is tight: wraps to two lines, never grows past them. */
export function PlayerName({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('line-clamp-2 min-w-0 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]', className)}>{children}</span>;
}
