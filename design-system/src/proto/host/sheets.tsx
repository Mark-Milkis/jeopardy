import * as React from 'react';
import { ExternalLinkIcon, FlagIcon, MinusIcon, PlusIcon, SearchIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { sortedByScore, usd } from '@/game/engine';
import { useGame } from '@/game/store';
import { Sheet } from '../sheet';

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void; container: HTMLElement | null };

/** Every player, any number of them: search past six, join order or score order, quick corrections, add a player. */
export function ScoresSheet({ open, onOpenChange, container }: SheetProps) {
  const { game: g, dispatch } = useGame();
  const [order, setOrder] = React.useState<'join' | 'score'>('join');
  const [query, setQuery] = React.useState('');
  const [name, setName] = React.useState('');
  const n = g.players.length;
  const list = (order === 'score' ? sortedByScore(g.players) : g.players).filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const rank = (id: string) => sortedByScore(g.players).findIndex((p) => p.id === id) + 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} container={container} title="Scores" description={`${n} players. Use the buttons to correct a score by $100.`}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" value={order} onValueChange={(v) => v && setOrder(v as 'join' | 'score')} aria-label="Order" className="w-full">
            <ToggleGroupItem value="join">Join order</ToggleGroupItem>
            <ToggleGroupItem value="score">By score</ToggleGroupItem>
          </ToggleGroup>
        </div>
        {n > 6 && (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a player" aria-label="Find a player" className="pl-10" />
          </div>
        )}
        <ul className="divide-y rounded-md border bg-studio-950">
          {list.length === 0 && <li className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No player matches “{query}”.</li>}
          {list.map((p) => (
            <li key={p.id} className="flex min-h-16 items-center gap-2 py-2 pl-3 pr-2">
              <span className="w-6 shrink-0 text-right font-display text-lg text-muted-foreground" aria-label={`Rank ${rank(p.id)}`}>
                {rank(p.id)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {p.id === g.controlId && (
                    <Badge variant="default">
                      <FlagIcon aria-hidden /> Control
                    </Badge>
                  )}
                  {!p.connected && <Badge variant="warn">Offline</Badge>}
                </span>
              </span>
              <span className={cn('w-[4.5rem] shrink-0 text-right font-display text-xl leading-none', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
              <Button variant="outline" size="icon" aria-label={`Subtract $100 from ${p.name}`} onClick={() => dispatch({ type: 'adjust', playerId: p.id, delta: -100 })}>
                <MinusIcon />
              </Button>
              <Button variant="outline" size="icon" aria-label={`Add $100 to ${p.name}`} onClick={() => dispatch({ type: 'adjust', playerId: p.id, delta: 100 })}>
                <PlusIcon />
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: 'addPlayer', name });
            setName('');
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a player" aria-label="New player name" maxLength={40} />
          <Button type="submit" variant="secondary">
            Add
          </Button>
        </form>
        <p className="text-[0.9375rem] leading-snug text-muted-foreground">There is no limit on the number of players.</p>
      </div>
    </Sheet>
  );
}

function SettingRow({ label, children, checked, onChange }: { label: string; children: React.ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  const id = React.useId();
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-base tracking-[0.06em] text-foreground">
          {label}
        </Label>
        <p id={`${id}-hint`} className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground">
          {children}
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
    </div>
  );
}

export function MenuSheet({ open, onOpenChange, container }: SheetProps) {
  const { game: g, dispatch } = useGame();
  const [confirm, setConfirm] = React.useState(false);
  React.useEffect(() => {
    if (!open) setConfirm(false);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} container={container} title="Game menu" description="Board settings and game actions.">
      <div className="divide-y">
        <section aria-label="Board settings">
          <h3 className="px-4 pb-1 pt-3 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">Audience board</h3>
          <SettingRow label="Show scores on board" checked={g.settings.showScoresOnBoard} onChange={(v) => dispatch({ type: 'setSetting', key: 'showScoresOnBoard', value: v })}>
            Off by default. When on, a score strip sits under the board and fits any number of players.
          </SettingRow>
          <SettingRow label="Show who's in control" checked={g.settings.showControl} onChange={(v) => dispatch({ type: 'setSetting', key: 'showControl', value: v })}>
            A thin bar names the player who picks next. It never shows scores.
          </SettingRow>
        </section>
        <section aria-label="Game actions" className="space-y-2 p-3">
          <Button variant="outline" className="w-full" disabled={g.phase !== 'BOARD'} onClick={() => { dispatch({ type: 'endRound' }); onOpenChange(false); }}>
            End round now
          </Button>
          {confirm ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setConfirm(false)}>
                Keep playing
              </Button>
              <Button variant="destructive" onClick={() => { dispatch({ type: 'reset' }); onOpenChange(false); }}>
                Reset now
              </Button>
            </div>
          ) : (
            <Button variant="outline-destructive" className="w-full" onClick={() => setConfirm(true)}>
              Reset game
            </Button>
          )}
          {confirm && <p className="text-[0.9375rem] leading-snug text-muted-foreground">Scores and the board reset. The same players stay in the game.</p>}
        </section>
        <section aria-label="Open other screens" className="grid grid-cols-2 gap-2 p-3">
          <Button asChild variant="ghost" className="col-span-2">
            <a href="/">Prototype home</a>
          </Button>
          <Button asChild variant="ghost">
            <a href="/board" target="_blank" rel="noreferrer">
              Audience board <ExternalLinkIcon />
            </a>
          </Button>
          <Button asChild variant="ghost">
            <a href="/guide" target="_blank" rel="noreferrer">
              Style guide <ExternalLinkIcon />
            </a>
          </Button>
        </section>
      </div>
    </Sheet>
  );
}
