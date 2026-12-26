import React from 'react';
import { HashRouter, Routes, Route, Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { ArrowRightIcon, LibraryIcon, PencilIcon, TvIcon } from 'lucide-react';
import { createRoom, GameProvider } from './services/gameService';
import { useWakeLock } from './hooks/useWakeLock';
import BoardView from './components/BoardView';
import PlayerView from './components/PlayerView';
import HostView from './components/HostView';
import SeasonsView from './components/SeasonsView';
import SeasonDetailView from './components/SeasonDetailView';
import EditorView from './components/EditorView';
import { VersionBadge } from './components/VersionBadge';
import { RoomModeChoice } from './components/RoomMode';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';

const TestLab = import.meta.env.DEV || import.meta.env.VITE_ENABLE_LAB === 'true'
  ? React.lazy(() => import('./lab/TestLab'))
  : null;

function Home({ board = false }: { board?: boolean }) {
  const navigate = useNavigate();
  const [code, setCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [phonesOnly, setPhonesOnly] = React.useState(false);

  async function host() {
    setBusy(true);
    try {
      navigate(`/host/${await createRoom(undefined, { phonesOnly })}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a game.');
      setBusy(false);
    }
  }

  return (
    <main className="h-full overflow-y-auto bg-stage text-foreground">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-8">
        <h1 className="text-center font-display text-[clamp(2.75rem,12vw,4rem)] uppercase leading-none text-gold-bright text-shadow-hard">Jeopardy Pro</h1>
        <form className="mt-10 space-y-3" onSubmit={e => {
          e.preventDefault();
          if (code.length === 4) navigate(`/${board ? 'board' : 'play'}/${code}`);
        }}>
          <Label htmlFor="code" className="justify-center text-lg">Four-digit game code</Label>
          <Input id="code" className="h-20 pl-[0.45em] text-center font-display text-5xl tracking-[0.45em] md:text-5xl"
            inputMode="numeric" autoComplete="off" required pattern="[0-9]{4}" maxLength={4} placeholder="----"
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          <Button type="submit" size="lg" className="w-full" disabled={busy || code.length !== 4}>
            {board ? 'Show the board' : 'Join a game'} <ArrowRightIcon />
          </Button>
        </form>
        <Button asChild variant="ghost" className="mt-2">
          <Link to={board ? '/' : code.length === 4 ? `/board/${code}` : '/board'}>{board ? 'Back to home' : <><TvIcon /> Show the board</>}</Link>
        </Button>
        {!board && (
          <>
            <div className="mt-5 space-y-3 border-t pt-7">
              <RoomModeChoice phonesOnly={phonesOnly} onChange={setPhonesOnly} />
              <Button size="lg" className="w-full" variant="secondary" loading={busy} onClick={host}>Host a game</Button>
              {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
            </div>
            <nav className="mt-3 flex flex-wrap justify-center">
              <Button asChild variant="ghost" className="px-3"><Link to="/seasons"><LibraryIcon /> Browse games</Link></Button>
              <Button asChild variant="ghost" className="px-3"><Link to="/editor"><PencilIcon /> Editor</Link></Button>
            </nav>
            {TestLab && <Link className="mt-4 self-center py-3 text-[0.9375rem] text-muted-foreground hover:underline" to="/lab">Multiplayer lab</Link>}
            <footer className="-mx-2 mt-4 flex flex-wrap items-center justify-center gap-x-4 text-center text-[0.8125rem] leading-5 text-muted-foreground">
              <span>
                Based on{' '}
                <a href="https://github.com/theGrue/jeopardy" target="_blank" rel="noopener" className="inline-block py-3 underline underline-offset-2 hover:text-foreground">theGrue/jeopardy</a>
                {' · Game data: '}
                <a href="https://www.j-archive.com/" target="_blank" rel="noopener" className="inline-block py-3 underline underline-offset-2 hover:text-foreground">J! Archive</a>
              </span>
              <VersionBadge compact />
            </footer>
          </>
        )}
      </div>
    </main>
  );
}

function NewRoom({ screen }: { screen: 'lab' | 'host' }) {
  const navigate = useNavigate();
  const request = React.useRef<Promise<string> | null>(null);
  const [error, setError] = React.useState('');
  React.useEffect(() => {
    let active = true;
    request.current ??= createRoom();
    request.current.then(code => {
      if (active) navigate(`/${screen}/${code}`, { replace: true });
    }, err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [navigate, screen]);
  return <main className="grid h-full place-content-center gap-4 text-center">
    <p role="status">{error || 'Creating a game…'}</p>
    <Link className="underline" to="/">Back to home</Link>
  </main>;
}

function AwakeOutlet() {
  useWakeLock();
  return <Outlet />;
}

function Room({ role, keepAwake }: { role: 'host' | 'board' | 'player'; keepAwake?: boolean }) {
  const { code } = useParams();
  // The lab embeds a real host route in an iframe alongside its simulated players.
  const awake = keepAwake && window.top === window;
  return (
    <GameProvider key={`${role}:${code}`} roomId={code} role={role}>
      {awake ? <AwakeOutlet /> : <Outlet />}
    </GameProvider>
  );
}

const library = (
  <>
    <Route path="seasons" element={<SeasonsView />} />
    <Route path="seasons/:seasonId" element={<SeasonDetailView />} />
    <Route path="editor/:id?" element={<EditorView />} />
  </>
);

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play" element={<Home />} />
        <Route path="/board" element={<Home board />} />
        <Route path="/host" element={<NewRoom screen="host" />} />
        <Route element={<GameProvider><Outlet /></GameProvider>}>{library}</Route>
        <Route path="/board/:code" element={<Room role="board" />}><Route index element={<BoardView />} /></Route>
        <Route path="/play/:code" element={<Room role="player" keepAwake />}><Route index element={<PlayerView />} /></Route>
        <Route path="/host/:code" element={<Room role="host" keepAwake />}>
          <Route index element={<HostView />} />
          {library}
        </Route>
        {TestLab && <>
          <Route path="/lab" element={<NewRoom screen="lab" />} />
          <Route path="/lab/:code" element={<Room role="host" />}>
            <Route index element={<React.Suspense fallback={<p role="status">Opening the lab…</p>}><TestLab /></React.Suspense>} />
          </Route>
        </>}
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  );
}
