import * as React from 'react';
import { MinusIcon, PlusIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { FINAL_GUESSES } from '@/game/data';
import { ddMax, maxFinalWager, playerById, type Game } from '@/game/engine';
import { useGame } from '@/game/store';

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const sample = <T,>(xs: T[], k: number) => [...xs].sort(() => Math.random() - 0.5).slice(0, k);

function status(g: Game): string {
  switch (g.phase) {
    case 'BOARD':
      return 'Board. Pick a clue on the host.';
    case 'CLUE':
      if (g.activePlayerId) return `${playerById(g, g.activePlayerId)?.name} is answering. Judge on the host.`;
      return g.buzzersOpen ? 'Buzzers are open. Simulate a buzz.' : 'Clue is up. Open the buzzers on the host, or try an early buzz.';
    case 'DAILY_DOUBLE':
      return g.dd.step === 'wager' ? 'Daily Double wager. Enter it on the host or lock it for the player.' : g.dd.step === 'clue' ? 'Daily Double clue. Judge on the host.' : 'Daily Double. Choose the player on the host.';
    case 'ROUND_END':
      return 'Round over. Continue on the host.';
    case 'FINAL_JEOPARDY':
      return g.final.step === 'wagers' ? 'Final Jeopardy. Players are wagering.' : 'Final clue. Players are answering.';
    case 'FINAL_REVEAL':
      return 'Reveals. Judge each answer on the host.';
    case 'GAME_OVER':
      return 'Game over.';
  }
}

/** Everything that stands in for the real world: other players, the network, a quick way to skip ahead. Not part of the app. */
export function PrototypeControls() {
  const { game: g, dispatch } = useGame();
  const n = g.players.length;
  const eligible = g.players.filter((p) => p.connected && !g.attempted.includes(p.id) && p.id !== g.activePlayerId);
  const [who, setWho] = React.useState<string>('');
  const buzzer = eligible.find((p) => p.id === who) ? who : eligible[0]?.id;
  const open = g.phase === 'CLUE' && g.buzzersOpen && !g.activePlayerId;
  const closedClue = g.phase === 'CLUE' && !g.buzzersOpen && !g.activePlayerId;

  const buzz = (id: string | undefined) => id && dispatch({ type: 'buzz', playerId: id, now: Date.now() });
  const race = () => {
    const k = Math.min(eligible.length, 3);
    const ms = [210, 230 + Math.floor(Math.random() * 120), 330 + Math.floor(Math.random() * 150)];
    dispatch({ type: 'race', entries: sample(eligible, k).map((p, i) => ({ playerId: p.id, ms: ms[i] })) });
  };
  const wagerAll = () =>
    g.players.forEach((p, i) => {
      const max = maxFinalWager(p);
      const w = max <= 0 ? 0 : Math.min(max, Math.max(0, Math.round((max * (0.3 + ((i * 37) % 7) / 10)) / 100) * 100));
      dispatch({ type: 'finalWager', playerId: p.id, wager: w });
    });
  const answerAll = () => g.players.forEach((p, i) => dispatch({ type: 'finalAnswer', playerId: p.id, answer: FINAL_GUESSES[i % FINAL_GUESSES.length] }));
  const ddPlayer = playerById(g, g.dd.playerId);

  return (
    <section aria-labelledby="proto-h" className="rounded-lg border-2 border-dashed border-white/30 p-4">
      <h2 id="proto-h" className="font-ui text-xl font-bold uppercase leading-none tracking-[0.06em]">
        Prototype controls
      </h2>
      <p className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground">
        Stand-ins for other players and the network, not part of the app. Open{' '}
        <a href="/board" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
          /board
        </a>{' '}
        in another window as a second screen; windows stay in sync.
      </p>

      <p className="mt-4 rounded-md bg-studio-800 px-3 py-2 text-[0.9375rem] leading-snug" role="status" aria-live="polite">
        <span className="font-semibold text-gold-bright">Now: </span>
        {status(g)}
      </p>

      <div className="mt-4 grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Players</h3>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" aria-label="Fewer players" disabled={n <= 3} onClick={() => dispatch({ type: 'setPlayers', count: n - 1, long: g.longNames })}>
              <MinusIcon />
            </Button>
            <output className="min-w-[5.5rem] text-center font-display text-3xl leading-none" aria-live="polite">
              {n}
              <span className="ml-1.5 font-ui text-base font-semibold uppercase tracking-[0.06em] text-muted-foreground">players</span>
            </output>
            <Button variant="outline" size="icon" aria-label="More players" disabled={n >= 12} onClick={() => dispatch({ type: 'setPlayers', count: n + 1, long: g.longNames })}>
              <PlusIcon />
            </Button>
          </div>
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="long-names" checked={g.longNames} onCheckedChange={(v) => dispatch({ type: 'setPlayers', count: n, long: v })} />
            <Label htmlFor="long-names" className="text-base normal-case tracking-normal text-foreground">
              Long names
            </Label>
          </div>
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="proto-scores" checked={g.settings.showScoresOnBoard} onCheckedChange={(v) => dispatch({ type: 'setSetting', key: 'showScoresOnBoard', value: v })} />
            <Label htmlFor="proto-scores" className="text-base normal-case tracking-normal text-foreground">
              Show scores on board
            </Label>
          </div>
          <p className="text-[0.9375rem] leading-snug text-muted-foreground">The same switch is in the host menu. The app has no player limit.</p>
        </div>

        <div className="space-y-3">
          <h3 className="font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Skip ahead</h3>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => dispatch({ type: 'fillRound' })} disabled={g.phase !== 'BOARD' && g.phase !== 'ROUND_END'}>
              Finish round
            </Button>
            <Button variant="outline" onClick={() => dispatch({ type: 'jumpFinal' })} disabled={g.phase === 'FINAL_JEOPARDY' || g.phase === 'FINAL_REVEAL' || g.phase === 'GAME_OVER'}>
              Go to Final
            </Button>
            <Button variant="outline-destructive" className="col-span-2" onClick={() => dispatch({ type: 'reset' })}>
              Reset game
            </Button>
          </div>
        </div>

        <div className="space-y-3 md:col-span-2 xl:col-span-1 2xl:col-span-2">
          <h3 className="font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Other players</h3>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] xl:grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_auto_auto]">
            <Select value={buzzer ?? ''} onValueChange={setWho} disabled={!open}>
              <SelectTrigger aria-label="Player who buzzes">
                <SelectValue placeholder="Nobody can buzz" />
              </SelectTrigger>
              <SelectContent>
                {eligible.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="secondary" disabled={!open} onClick={() => buzz(buzzer)}>
              Buzz
            </Button>
            <Button variant="secondary" disabled={!open} onClick={() => buzz(pick(eligible)?.id)}>
              Random buzz
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={!open || eligible.length < 2} onClick={race}>
              Race of {Math.min(3, Math.max(2, eligible.length))}
            </Button>
            <Button variant="outline" disabled={!closedClue} onClick={() => buzz(pick(eligible)?.id)}>
              Early buzz
            </Button>
            <Button variant="outline" disabled={!(g.phase === 'DAILY_DOUBLE' && g.dd.step === 'wager' && ddPlayer)} onClick={() => ddPlayer && dispatch({ type: 'ddWager', wager: Math.min(ddMax(g, ddPlayer), 1000) })}>
              Lock Daily Double wager
            </Button>
            <Button variant="outline" disabled={!(g.phase === 'FINAL_JEOPARDY' && g.final.step === 'wagers')} onClick={wagerAll}>
              Everyone wagers
            </Button>
            <Button variant="outline" className="col-span-2" disabled={!(g.phase === 'FINAL_JEOPARDY' && g.final.step === 'clue')} onClick={answerAll}>
              Everyone answers Final
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
