import * as React from 'react';
import { ImageIcon } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useElementSize } from '@/hooks/useMedia';
import { cn } from '@/lib/utils';
import { useGame } from '@/services/gameService';
import { GamePhase } from '@/types';

/**
 * The host's full board for tablets and desktops. Unlike the audience board it shows each clue's text and its response,
 * so the host can read ahead. Tiles size their text to the room they get; the full clue is always in the tooltip.
 */
export function HostBoard() {
  const { gameState: g, openClue } = useGame();
  const [ref, size] = useElementSize<HTMLDivElement>();
  const cats = g.categories;
  const rows = Math.max(1, ...cats.map((c) => c.clues.length));
  const browsing = g.phase === GamePhase.BOARD;

  const headH = 76;
  const gap = 6;
  const tileH = size.h > 0 ? (size.h - headH - gap * rows) / rows : 120;
  const showAnswer = tileH >= 110;
  const lines = Math.max(1, Math.min(6, Math.floor((tileH - 30 - (showAnswer ? 24 : 0) - 14) / 17)));

  return (
    <TooltipProvider delayDuration={450}>
      <div ref={ref} className="min-h-0 flex-1 p-3">
        <div
          className="grid h-full gap-1.5"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, cats.length)}, minmax(0, 1fr))`, gridTemplateRows: `${headH}px repeat(${rows}, minmax(0, 1fr))` }}
        >
          {cats.map((c) => (
            <div key={c.id} className="flex min-w-0 flex-col justify-center gap-0.5 overflow-hidden rounded-sm bg-board-category px-2 py-1.5 shadow-tile">
              <h2 className="line-clamp-2 font-ui text-base font-bold uppercase leading-[1.1] tracking-[0.04em] text-white [overflow-wrap:anywhere]" title={c.title}>
                {c.title}
              </h2>
              {c.comment && (
                <p className="line-clamp-1 text-[0.8125rem] leading-tight text-studio-200" title={c.comment}>
                  {c.comment}
                </p>
              )}
            </div>
          ))}
          {Array.from({ length: rows }, (_, row) =>
            cats.map((c) => {
              const k = c.clues[row];
              if (!k) return <div key={`${c.id}-${row}`} className="rounded-sm bg-studio-900" />;
              const active = k.id === g.activeClueId;
              if (k.isCompleted) {
                return (
                  <div key={k.id} className="flex min-w-0 flex-col items-start justify-center gap-0.5 rounded-sm bg-studio-900 px-2 py-1.5 text-studio-400" aria-label={`${c.title} ${k.value}, played`}>
                    <span className="font-display text-lg leading-none line-through">{k.value}</span>
                    <span className="font-ui text-[0.8125rem] font-semibold uppercase tracking-[0.08em]">Played</span>
                  </div>
                );
              }
              return (
                <Tooltip key={k.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={!browsing}
                      onClick={() => openClue(k.id)}
                      aria-label={`${c.title} ${k.value}${k.isDailyDouble ? ', Daily Double' : ''}. ${k.question}`}
                      className={cn(
                        'relative flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden rounded-sm border-2 px-2 py-1.5 text-left transition-[filter,transform] enabled:cursor-pointer enabled:hover:brightness-125 enabled:active:translate-y-px',
                        active ? 'border-primary bg-studio-700 shadow-[0_0_0_2px_var(--color-gold-bright)]' : 'border-studio-500 bg-board-cell',
                        !browsing && !active && 'opacity-60',
                      )}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className="font-display text-lg leading-none text-gold text-shadow-hard">{k.value}</span>
                        <span className="flex items-center gap-1">
                          {k.media && k.media.length > 0 && <ImageIcon className="size-4 text-media" aria-label="Has media" />}
                          {k.isDailyDouble && <span className="rounded-sm bg-dd px-1 font-ui text-[0.8125rem] font-bold leading-4 text-white">DD</span>}
                        </span>
                      </span>
                      <span className="overflow-hidden font-clue text-[0.8125rem] leading-[17px] text-studio-200 [overflow-wrap:anywhere]" style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }}>
                        {k.question}
                      </span>
                      {showAnswer && <span className="mt-auto truncate font-ui text-[0.8125rem] font-semibold leading-none text-gold-bright">{k.answer}</span>}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-sm">
                    <span className="block font-clue font-bold">{k.question}</span>
                    <span className="mt-1 block text-[0.8125rem] font-semibold text-ink-2">Response: {k.answer}</span>
                  </TooltipContent>
                </Tooltip>
              );
            }),
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
