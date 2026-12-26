import * as React from 'react';

import { GameProvider, mainStore } from '@/game/store';
import { BoardPage, Hub, HostPage, PlayerPage } from '@/pages/hub';
import { usePath } from '@/router';

const StyleGuide = React.lazy(() => import('@/pages/guide').then((m) => ({ default: m.StyleGuide })));

/** Prototype shell: path routes over one shared game. The style guide loads on demand. */
export function App() {
  const path = usePath();
  let page: React.ReactNode;
  switch (path) {
    case '/host':
      page = <HostPage />;
      break;
    case '/board':
      page = <BoardPage />;
      break;
    case '/player':
      page = <PlayerPage />;
      break;
    case '/guide':
      page = (
        <React.Suspense fallback={<div className="min-h-dvh bg-stage" />}>
          <StyleGuide />
        </React.Suspense>
      );
      break;
    default:
      page = <Hub />;
  }
  return <GameProvider store={mainStore}>{page}</GameProvider>;
}
