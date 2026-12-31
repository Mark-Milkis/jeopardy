import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, BotIcon, ClipboardListIcon, ExternalLinkIcon, PlusIcon, TvIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useMediaQuery } from '@/hooks/useMedia';
import { cn } from '@/lib/utils';
import { useGame } from '@/services/gameService';
import { GamePhase } from '@/types';
import { buzzDelaySeconds, finalClue, playerById } from '@/utils/game';
import { PhoneLink } from './PhoneLink';
import { PlayerSeat, type Seat } from './PlayerSeat';

const id = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2, '0')).join('');

function createSeat(name: string, index: number, bot = false): Seat {
  // The first two bots deliberately send in the opposite order to their reaction times.
  const [reaction, delay] = [[240, 40], [260, 0], [270, 10]][index % 3];
  return { key: id(), name, bot, reaction, delay, wager: 50, accuracy: 75 };
}

export default function TestLab() {
  const { gameState: game, isConnected, removePlayer, updateSettings, updateBoosts } = useGame();
  const roomId = game.gameId;
  const key = `multiplayer-lab:${roomId}`;
  const [seats, setSeats] = React.useState<Seat[]>(() => {
    const saved = sessionStorage.getItem(key);
    return saved ? JSON.parse(saved) : ['Maya', 'Theo', 'Jules'].map((name, i) => createSeat(name, i));
  });
  React.useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(seats));
  }, [key, seats]);
  const [name, setName] = React.useState('');
  const [wide, setWide] = React.useState(false);
  const [phoneWidth, setPhoneWidth] = React.useState<'fit' | '390' | '320'>('fit');
  const phones = !!game.phonesOnly;
  const canFitDesktop = useMediaQuery('(min-width: 1408px)');
  const wideHost = canFitDesktop && wide;
  const host = React.useRef<HTMLElement>(null);
  const players = React.useRef<HTMLElement>(null);
  const connected = game.players.filter(p => p.isConnected).length;
  const active = game.phase === GamePhase.CLUE && game.round !== 'FINAL_JEOPARDY' && playerById(game, game.activePlayerId);
  const seconds = buzzDelaySeconds(game);
  const allBots = seats.length > 0 && seats.every(s => s.bot);
  const names = new Set([...seats, ...game.players].map(p => p.name.toLowerCase()));
  const duplicate = !!name.trim() && names.has(name.trim().toLowerCase());
  const screen = (role: string) => `#/${role}/${roomId}`;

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
        <PhoneLink />
      </header>

      <main className={cn('grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-3 pb-4 sm:px-5 lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden',
        wideHost ? 'grid-cols-[minmax(0,1fr)_20rem]' : 'lg:grid-cols-[clamp(22rem,28vw,26rem)_minmax(0,1fr)]')}>
        <section ref={host} className="flex h-[min(75dvh,46rem)] min-h-[32rem] min-w-0 flex-col lg:h-full lg:min-h-0">
          <div className="flex h-12 shrink-0 items-center gap-2">
            <h2 className="type-label flex items-center gap-2"><ClipboardListIcon className="size-5" /> Host</h2>
            <Button asChild size="icon" variant="ghost">
              <a href={screen('host')} target="_blank" rel="noreferrer" aria-label="Open host in a new tab"><ExternalLinkIcon /></a>
            </Button>
            {canFitDesktop && (
              <Label className="ml-auto min-h-11 cursor-pointer">
                Wide host <Switch checked={wide} onCheckedChange={setWide} />
              </Label>
            )}
          </div>
          <iframe title="Host" src={screen('host')} className="min-h-0 w-full flex-1 rounded-lg border shadow-sheet" />
        </section>

        <div className={cn('min-w-0 lg:overflow-y-auto lg:pr-2 lg:pb-2', wideHost ? 'grid content-start gap-4' : 'space-y-4')}>
          <div className={cn('grid gap-4', !wideHost && 'sm:grid-cols-[minmax(0,1.35fr)_minmax(18rem,1fr)]')}>
            <section className="min-w-0">
              <h2 className="type-label flex h-12 items-center gap-2">
                <TvIcon className="size-5" /> Audience board{phones && ' (optional)'}
                <Button asChild size="icon" variant="ghost">
                  <a href={screen('board')} target="_blank" rel="noreferrer" aria-label="Open audience board in a new tab"><ExternalLinkIcon /></a>
                </Button>
              </h2>
              <iframe title="Audience board" src={screen('board')} className="aspect-video w-full rounded-md bg-grout shadow-sheet" />
            </section>

            <section ref={players} className={cn('flex min-w-0 flex-col scroll-mt-3', !wideHost && 'sm:pt-12')}>
              <form className="space-y-2" onSubmit={e => {
                e.preventDefault();
                if (duplicate) return;
                const seat = createSeat(name.trim(), seats.length);
                setSeats(previous => seat.name ? [...previous, seat] : [{ ...seat, delay: 0 }, ...previous]);
                setName('');
              }}>
                <Label htmlFor="new-name">Player name (optional)</Label>
                <div className="flex gap-2">
                  <Input id="new-name" placeholder="e.g. Riley" value={name} maxLength={40} autoComplete="off" onChange={e => setName(e.target.value)} aria-invalid={duplicate} />
                  <Button type="submit" className="px-3" disabled={duplicate}><PlusIcon /> {name.trim() ? 'Add player' : 'Add empty seat'}</Button>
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
                  phones && game.phase === GamePhase.BOARD && game.playerPicks ? 'Phones only: the player in control taps a clue on their own screen, and a bot in control picks for itself, the first clue of a round included. You can open any clue from the host screen.' :
                  phones ? 'Phones only: every seat shows the board, the clue and the response. You open each clue from the host screen, then arm the buzzers.' :
                  'Play each seat yourself or switch on bots to buzz automatically. You judge every answer as host.'}
              </div>
            </section>
          </div>

          <section aria-labelledby="room-title" className={cn('flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3', wideHost && 'order-first')}>
            <h2 id="room-title" className="type-label">Room</h2>
            <Label className="flex min-h-11 cursor-pointer items-center gap-2">
              <Switch checked={phones} onCheckedChange={phonesOnly => updateSettings({ phonesOnly })} /> Phones only
            </Label>
            <Label className={cn('flex min-h-11 items-center gap-2', phones ? 'cursor-pointer' : 'opacity-60')}>
              <Switch checked={!!game.playerPicks} disabled={!phones} onCheckedChange={playerPicks => updateSettings({ playerPicks })} /> Player in control picks
            </Label>
            <div className="flex items-center gap-2">
              <span id="phone-width" className="type-label">Phone width</span>
              <ToggleGroup type="single" value={phoneWidth} onValueChange={value => value && setPhoneWidth(value as typeof phoneWidth)} aria-labelledby="phone-width">
                <ToggleGroupItem value="fit">Fit</ToggleGroupItem>
                <ToggleGroupItem value="390">390</ToggleGroupItem>
                <ToggleGroupItem value="320">320</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </section>

          <section aria-labelledby="players-title" className={wideHost ? 'order-first min-w-0 pt-3' : undefined}>
            <h2 id="players-title" className="type-label mb-3 border-t pt-4">Player screens · {seats.length}</h2>
            {seats.length === 0 && <p className="text-muted-foreground">Add a player or three bots to start a race.</p>}
            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: phoneWidth === 'fit' ? `repeat(auto-fit,minmax(min(100%,${phones ? 20 : 17}rem),1fr))` : `repeat(auto-fill,minmax(min(100%,${phoneWidth}px),${phoneWidth}px))` }}
            >
              {seats.map(seat => (
                <PlayerSeat
                  key={seat.key}
                  roomId={roomId}
                  finalResponse={finalClue(game)?.clue.answer}
                  seat={seat}
                  updateBoosts={updateBoosts}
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
