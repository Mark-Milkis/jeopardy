import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, BotIcon, ClipboardListIcon, ExternalLinkIcon, PlusIcon, TvIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GameProvider, useGame } from '@/services/gameService';
import { GamePhase } from '@/types';
import { buzzDelaySeconds, playerById } from '@/utils/game';
import { PhoneLink } from './PhoneLink';
import { PlayerSeat, type Seat } from './PlayerSeat';

const LAB_KEY = 'multiplayer-lab-v1';
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2, '0')).join('');

function createSeat(name: string, index: number, bot = false): Seat {
  // The first two bots deliberately send in the opposite order to their reaction times.
  const [reaction, delay] = [[240, 40], [260, 0], [270, 10]][index % 3];
  return { key: id(), name, bot, reaction, delay, wager: 50, accuracy: 75 };
}

function initialLab(): { roomId: string; seats: Seat[] } {
  const saved = sessionStorage.getItem(LAB_KEY);
  if (saved) return JSON.parse(saved);
  return { roomId: `lab-${id()}`, seats: ['Maya', 'Theo', 'Jules'].map((name, i) => createSeat(name, i)) };
}

export default function TestLab() {
  const [{ roomId, seats }, setLab] = React.useState(initialLab);
  React.useEffect(() => {
    sessionStorage.setItem(LAB_KEY, JSON.stringify({ roomId, seats }));
  }, [roomId, seats]);

  return (
    <GameProvider roomId={roomId} seat="monitor">
      <Lab roomId={roomId} seats={seats} setSeats={update => setLab(lab => ({ ...lab, seats: update(lab.seats) }))} />
    </GameProvider>
  );
}

type LabProps = {
  roomId: string;
  seats: Seat[];
  setSeats: (update: (seats: Seat[]) => Seat[]) => void;
};

function Lab({ roomId, seats, setSeats }: LabProps) {
  const { gameState: game, isConnected, removePlayer } = useGame();
  const [name, setName] = React.useState('');
  const host = React.useRef<HTMLElement>(null);
  const players = React.useRef<HTMLElement>(null);
  const connected = game.players.filter(p => p.isConnected).length;
  const active = game.phase === GamePhase.CLUE && game.round !== 'FINAL_JEOPARDY' && playerById(game, game.activePlayerId);
  const seconds = buzzDelaySeconds(game);
  const allBots = seats.length > 0 && seats.every(s => s.bot);
  const names = new Set([...seats, ...game.players].map(p => p.name.toLowerCase()));
  const duplicate = names.has(name.trim().toLowerCase());
  const screen = (role: string) => `?lab=${roomId}#/${role}`;

  function addBots() {
    const bots: Seat[] = [];
    for (let n = 1; bots.length < 3; n++) {
      if (!names.has(`bot ${n}`)) bots.push(createSeat(`Bot ${n}`, bots.length, true));
    }
    setSeats(previous => [...previous, ...bots]);
  }

  return (
    <div className="flex h-full flex-col bg-stage">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-studio-900 px-3 py-2 sm:px-5">
        <Button asChild variant="ghost" size="icon">
          <Link to="/" aria-label="Back to home"><ArrowLeftIcon /></Link>
        </Button>
        <h1 className="font-display text-2xl uppercase text-gold-bright text-shadow-hard sm:text-3xl">Multiplayer lab</h1>
        <div className="flex items-center gap-1 max-lg:order-last max-lg:w-full">
          <span role="status" className="type-label mr-auto text-ok">
            {isConnected ? `${connected} connected` : <span className="text-warn">Connecting…</span>}
          </span>
          <Button variant="ghost" className="px-3 lg:hidden" onClick={() => host.current?.scrollIntoView()}>Host</Button>
          <Button variant="ghost" className="px-3 lg:hidden" onClick={() => players.current?.scrollIntoView()}>Players</Button>
        </div>
        <PhoneLink roomId={roomId} />
      </header>

      <main className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-3 pb-4 sm:px-5 lg:grid-cols-[clamp(22rem,28vw,26rem)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
        <section ref={host} className="flex h-[min(75dvh,46rem)] min-h-[32rem] min-w-0 flex-col lg:h-full lg:min-h-0">
          <h2 className="type-label flex h-12 shrink-0 items-center gap-2"><ClipboardListIcon className="size-5" /> Host</h2>
          <iframe title="Host" src={screen('host')} className="min-h-0 w-full flex-1 rounded-lg border shadow-sheet" />
        </section>

        <div className="min-w-0 space-y-4 lg:overflow-y-auto lg:pr-2 lg:pb-2">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.35fr)_minmax(18rem,1fr)]">
            <section className="min-w-0">
              <h2 className="type-label flex h-12 items-center gap-2">
                <TvIcon className="size-5" /> Audience board
                <Button asChild size="icon" variant="ghost">
                  <a href={screen('board')} target="_blank" rel="noreferrer" aria-label="Open audience board in a new tab"><ExternalLinkIcon /></a>
                </Button>
              </h2>
              <iframe title="Audience board" src={screen('board')} className="aspect-video w-full rounded-md bg-grout shadow-sheet" />
            </section>

            <section ref={players} className="flex min-w-0 flex-col scroll-mt-3 sm:pt-12">
              <form className="space-y-2" onSubmit={e => {
                e.preventDefault();
                if (!name.trim() || duplicate) return;
                const seat = createSeat(name.trim(), seats.length);
                setSeats(previous => [...previous, seat]);
                setName('');
              }}>
                <Label htmlFor="new-name">Player name</Label>
                <div className="flex gap-2">
                  <Input id="new-name" placeholder="e.g. Riley" value={name} maxLength={40} autoComplete="off" onChange={e => setName(e.target.value)} aria-invalid={duplicate} />
                  <Button type="submit" disabled={!name.trim() || duplicate}><PlusIcon /> Add player</Button>
                </div>
                {duplicate && <p role="alert" className="text-bad">That name is taken. Try another.</p>}
              </form>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" className="flex-1 px-3" onClick={addBots}><BotIcon /> Add 3 bots</Button>
                {seats.length > 0 && (
                  <Button variant="outline" className="flex-1 px-3" onClick={() => setSeats(previous => previous.map(s => ({ ...s, bot: !allBots })))}>
                    {allBots ? 'All manual' : 'All bots'}
                  </Button>
                )}
              </div>
              <div className="mt-4 border-t pt-3 text-base leading-snug text-muted-foreground" aria-live="polite">
                {active ? (
                  <p className="[overflow-wrap:anywhere]"><strong className="text-foreground">{active.name} buzzed first</strong>{seconds !== null && ` · ${Math.round(seconds * 1000)} ms after opening`}</p>
                ) : game.phase === GamePhase.GAME_OVER ? 'Start a new game from the host screen to keep these players and reset scores.' :
                  game.round === 'FINAL_JEOPARDY' ? 'Bots submit their own wagers and answers. You judge each response as host.' :
                  game.phase === GamePhase.DAILY_DOUBLE ? 'Choose the player on the host screen. Bots wager automatically. You show the clue and judge the answer.' :
                  game.buzzersOpen ? 'Buzzers open. Tap a player’s pad to join the race.' :
                  'Play each seat yourself or switch on bots to buzz automatically. You judge every answer as host.'}
              </div>
            </section>
          </div>

          <section aria-labelledby="players-title">
            <h2 id="players-title" className="type-label mb-3 border-t pt-4">Player screens · {seats.length}</h2>
            {seats.length === 0 && <p className="text-muted-foreground">Add a player or three bots to start a race.</p>}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3">
              {seats.map(seat => (
                <PlayerSeat
                  key={seat.key}
                  roomId={roomId}
                  seat={seat}
                  update={changes => setSeats(previous => previous.map(s => s.key === seat.key ? { ...s, ...changes } : s))}
                  remove={playerId => {
                    if (playerId) removePlayer(playerId);
                    setSeats(previous => previous.filter(s => s.key !== seat.key));
                  }}
                />
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
