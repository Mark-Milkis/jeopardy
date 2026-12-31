import React from 'react';

import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMedia';
import { useGame } from '../services/gameService';
import { GamePhase } from '../types';
import { finalStep } from '../utils/game';
import { HostBoard } from './host/large';
import { HostBar, HostScores, Notice, ScoresPanel } from './host/parts';
import { InviteSheet, MenuSheet, ScoresSheet } from './host/sheets';
import { ClueView, DailyDoubleView, FinalPanel, GameOverView, PickView, RoundEndView, StartView } from './host/views';

type SheetName = 'scores' | 'menu' | 'invite' | null;

/**
 * The host screen. Under 1024px it is the phone layout: one step at a time with the action pinned at the bottom.
 * From 1024px up it is the large layout: a host-only board that shows every clue and response, with scores
 * and the current step in a column beside it. Both drive the same game through the same panels.
 */
const HostView: React.FC = () => {
  const { gameState: g, armBuzzers, notice, noticeTone, dismissNotice } = useGame();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null);
  const [sheet, setSheet] = React.useState<SheetName>(null);

  const step = finalStep(g);
  const noGame = g.categories.length === 0 && g.phase !== GamePhase.GAME_OVER;
  const over = g.phase === GamePhase.GAME_OVER;

  // Space opens the buzzers while a clue is being read
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, button, a, [role="radio"], [contenteditable="true"]') || t.closest('[role="dialog"]'))) return;
      if (g.phase === GamePhase.CLUE && g.round !== 'FINAL_JEOPARDY' && !g.buzzersOpen && !g.activePlayerId && g.players.length > 0) {
        e.preventDefault();
        armBuzzers();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [g.phase, g.round, g.buzzersOpen, g.activePlayerId, g.players.length, armBuzzers]);

  const panel = (slot: 'all' | 'side') => {
    if (noGame) return <StartView />;
    if (over) return <GameOverView slot={slot} />;
    if (step === 'wagers' || step === 'clue' || step === 'reveal') return <FinalPanel slot={slot} />;
    switch (g.phase) {
      case GamePhase.BOARD:
        return <PickView slot={slot} />;
      case GamePhase.CLUE:
        return <ClueView />;
      case GamePhase.DAILY_DOUBLE:
        return <DailyDoubleView />;
      case GamePhase.ROUND_END:
        return <RoundEndView slot={slot} onScores={() => setSheet('scores')} />;
      default:
        return null;
    }
  };

  const mainArea = () => {
    if (noGame)
      return (
        <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
          <StartView />
        </div>
      );
    if (over) return <GameOverView slot="main" />;
    if (step === 'wagers' || step === 'clue' || step === 'reveal') return <FinalPanel slot="main" />;
    if (g.phase === GamePhase.ROUND_END) return <RoundEndView slot="main" />;
    return <HostBoard />;
  };

  const key = `${g.phase}-${step ?? ''}-${g.activeClueId ?? ''}-${g.dailyDoublePlayerId ?? ''}`;
  const hideScores = over || g.phase === GamePhase.FINAL_REVEAL;

  return (
    <div ref={setRoot} className="relative h-full overflow-hidden bg-background text-foreground">
      <div className={cn('flex h-full min-h-0 flex-col', !wide && 'mx-auto max-w-2xl border-x')}>
        <HostBar wide={wide} onMenu={() => setSheet('menu')} onInvite={() => setSheet('invite')}
          onPlayers={!wide && hideScores ? () => setSheet('scores') : undefined} />
        {notice && sheet !== 'scores' && (
          <div className="shrink-0 border-b px-3 py-2">
            <Notice tone={noticeTone} onDismiss={dismissNotice}>
              {notice}
            </Notice>
          </div>
        )}
        {wide ? (
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
            <main className="flex min-h-0 min-w-0 flex-col">{mainArea()}</main>
            <aside className="flex min-h-0 flex-col border-l bg-studio-950" aria-label="Scores and current step">
              <ScoresPanel onManage={() => setSheet('scores')} />
              <div key={key} className="contents">
                {noGame ? <div className="flex-1" /> : panel('side')}
              </div>
            </aside>
          </div>
        ) : (
          <>
            {!hideScores && <HostScores onOpen={() => setSheet('scores')} />}
            <div key={key} className="contents">
              {panel('all')}
            </div>
          </>
        )}
      </div>
      <ScoresSheet open={sheet === 'scores'} onOpenChange={(o) => setSheet(o ? 'scores' : null)} container={root} />
      <InviteSheet open={sheet === 'invite'} onOpenChange={(o) => setSheet(o ? 'invite' : null)} container={root} />
      <MenuSheet open={sheet === 'menu'} onOpenChange={(o) => setSheet(o ? 'menu' : null)} container={root} />
    </div>
  );
};

export default HostView;
