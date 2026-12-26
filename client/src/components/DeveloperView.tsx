import React from 'react';
import HostView from './HostView';
import PlayerView from './PlayerView';
import { GameProvider, useGame } from '@/services/gameService';

/** Host and player share a game, never a socket or credentials. */
const DeveloperView: React.FC = () => {
  const { gameState: { gameId } } = useGame();
  return (
    <div className="flex h-full w-full gap-1 overflow-hidden bg-grout">
      <div className="relative min-w-0 flex-1">
        <HostView />
      </div>

      <aside className="z-10 flex w-[375px] shrink-0 flex-col gap-4 overflow-y-auto bg-studio-950 p-4 shadow-sheet" aria-label="Player simulator">
        <div className="border-b pb-3">
          <h2 className="font-display text-2xl uppercase leading-none text-gold-bright">Dev console</h2>
          <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
            {import.meta.env.DEV ?
              <>For more players, open the <a className="underline" href="#/lab">multiplayer lab</a>.</> :
              `For more players, join game ${gameId} on separate devices.`}
          </p>
        </div>
        <div className="min-h-[34rem] flex-1 overflow-hidden rounded-[1.75rem] border-[6px] border-grout bg-background shadow-sheet">
          <GameProvider roomId={gameId} seat="console"><PlayerView /></GameProvider>
        </div>
      </aside>
    </div>
  );
};

export default DeveloperView;
