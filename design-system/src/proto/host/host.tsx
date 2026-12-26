import * as React from 'react';

import { cn } from '@/lib/utils';
import { useGame } from '@/game/store';
import { HostBar, HostScores } from './parts';
import { MenuSheet, ScoresSheet } from './sheets';
import { ClueView, DailyDoubleView, FinalClueView, FinalRevealView, FinalWagersView, GameOverView, PickView, RoundEndView } from './views';

/**
 * The host screen, phone-first. The same component runs unframed on /host and inside a phone frame on the hub.
 * It sizes to its parent, so the parent must give it a height.
 */
export function HostApp({ className, initialSheet = null }: { className?: string; initialSheet?: 'scores' | 'menu' | null }) {
  const { game: g } = useGame();
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null);
  const [sheet, setSheet] = React.useState<'scores' | 'menu' | null>(initialSheet);

  let view: React.ReactNode;
  switch (g.phase) {
    case 'BOARD':
      view = <PickView />;
      break;
    case 'CLUE':
      view = <ClueView />;
      break;
    case 'DAILY_DOUBLE':
      view = <DailyDoubleView />;
      break;
    case 'ROUND_END':
      view = <RoundEndView onScores={() => setSheet('scores')} />;
      break;
    case 'FINAL_JEOPARDY':
      view = g.final.step === 'wagers' ? <FinalWagersView /> : <FinalClueView />;
      break;
    case 'FINAL_REVEAL':
      view = <FinalRevealView />;
      break;
    case 'GAME_OVER':
      view = <GameOverView />;
      break;
  }

  const hideScores = g.phase === 'GAME_OVER' || g.phase === 'FINAL_REVEAL';

  return (
    <div ref={setRoot} className={cn('relative flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground', className)}>
      <HostBar onMenu={() => setSheet('menu')} />
      {!hideScores && <HostScores onOpen={() => setSheet('scores')} />}
      <div key={`${g.phase}-${g.dd.step}-${g.final.step}-${g.activeClueId ?? ''}`} className="contents">
        {view}
      </div>
      <ScoresSheet open={sheet === 'scores'} onOpenChange={(o) => setSheet(o ? 'scores' : null)} container={root} />
      <MenuSheet open={sheet === 'menu'} onOpenChange={(o) => setSheet(o ? 'menu' : null)} container={root} />
    </div>
  );
}
