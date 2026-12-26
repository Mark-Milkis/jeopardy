import React from 'react';
import { HashRouter, Routes, Route, Link, Outlet, useLocation } from 'react-router-dom';
import { ClipboardListIcon, FlaskConicalIcon, LibraryIcon, SmartphoneIcon, TvIcon, WrenchIcon } from 'lucide-react';
import { GameProvider } from './services/gameService';
import BoardView from './components/BoardView';
import PlayerView from './components/PlayerView';
import HostView from './components/HostView';
import DeveloperView from './components/DeveloperView';
import SeasonsView from './components/SeasonsView';
import SeasonDetailView from './components/SeasonDetailView';
import EditorView from './components/EditorView';

const TestLab = import.meta.env.DEV ? React.lazy(() => import('./lab/TestLab')) : null;
const room = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('lab') : null;
const labRoom = room && /^lab-[a-f0-9]{12}$/.test(room) ? room : undefined;
const labSeat = labRoom ? window.location.hash : undefined;

const DESTINATIONS = [
  { to: '/host', title: 'Host', text: 'Run the game: pick clues, open the buzzers, judge.', Icon: ClipboardListIcon },
  { to: '/board', title: 'Audience board', text: 'The TV view. Put it on the big screen.', Icon: TvIcon },
  { to: '/play', title: 'Player', text: 'A phone buzzer. Open it on each player’s device.', Icon: SmartphoneIcon },
  { to: '/seasons', title: 'Browse games', text: 'Pick a season or your own games to load.', Icon: LibraryIcon },
  { to: '/dev', title: 'Dev console', text: 'Host and one player side by side, for testing.', Icon: WrenchIcon },
  ...(TestLab && !labRoom ? [{ to: '/lab', title: 'Multiplayer lab', text: 'Rehearse with a host, a board and multiple players or bots.', Icon: FlaskConicalIcon }] : []),
];

const Navigation = () => {
  const location = useLocation();
  if (location.pathname !== '/') return null;

  return (
    <div className="h-full overflow-y-auto bg-stage text-foreground">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center px-5 py-10 sm:px-8">
        <h1 className="font-display text-5xl uppercase leading-none tracking-[0.02em] text-gold-bright text-shadow-hard sm:text-7xl">Jeopardy Pro</h1>
        <p className="mt-4 max-w-xl text-lg leading-snug text-muted-foreground">Choose a screen. The host runs the game; everyone else joins from the board and player screens.</p>

        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map(({ to, title, text, Icon }) => (
            <li key={to}>
              <Link to={to} className="group flex h-full min-h-28 items-start gap-4 rounded-lg border bg-card p-4 transition-colors hover:border-gold hover:bg-studio-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold-bright">
                <span className="grid size-12 shrink-0 place-items-center rounded-md bg-studio-900 text-gold-bright group-hover:bg-studio-800">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-ui text-xl font-bold uppercase leading-tight tracking-[0.04em]">{title}</span>
                  <span className="mt-1 block text-base leading-snug text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <HashRouter>
      <Routes>
        {TestLab && !labRoom && (
          <Route path="/lab" element={<React.Suspense fallback={<p role="status">Opening the lab…</p>}><TestLab /></React.Suspense>} />
        )}
        <Route element={<GameProvider roomId={labRoom} seat={labSeat}><Outlet /></GameProvider>}>
          <Route path="/" element={<Navigation />} />
          <Route path="/board" element={<BoardView />} />
          <Route path="/play" element={<PlayerView />} />
          <Route path="/host" element={<HostView />} />
          <Route path="/dev" element={<DeveloperView />} />
          <Route path="/seasons" element={<SeasonsView />} />
          <Route path="/seasons/:seasonId" element={<SeasonDetailView />} />
          <Route path="/editor" element={<EditorView />} />
          <Route path="/editor/:id" element={<EditorView />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};

export default App;