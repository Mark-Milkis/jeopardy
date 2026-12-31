import * as React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLinkIcon, FlagIcon, MinusIcon, PencilIcon, PlusIcon, SearchIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Sheet } from '@/components/jeopardy/sheet';
import { BoostControls, BoostMark } from '@/components/jeopardy/boosts';
import { VersionBadge } from '@/components/VersionBadge';
import { cn } from '@/lib/utils';
import { useGame, useLibraryRoot } from '@/services/gameService';
import { GamePhase } from '@/types';
import type { Player } from '@/types';
import { outIds, rankOf, sortedByScore, usd } from '@/utils/game';
import { Notice, PlayerName } from './parts';
import { RoomInvite } from '../RoomInvite';
import { RoomModeChoice } from '../RoomMode';

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void; container: HTMLElement | null };

const NAME_MAX = 40;

function PlayerRow({ p, rank, isControl, isOut }: { p: Player; rank?: number; isControl: boolean; isOut?: boolean }) {
  const { gameState, updateScore, renamePlayer, removePlayer, updateBoosts } = useGame();
  const [boosting, setBoosting] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(p.name);
  const [confirm, setConfirm] = React.useState(false);
  const uid = React.useId();

  const close = () => {
    setEditing(false);
    setConfirm(false);
  };

  return (
    <li className="px-3 py-2">
      <div className="flex min-h-12 items-center gap-2">
        {rank !== undefined && (
          <span className="w-6 shrink-0 text-right font-display text-lg text-muted-foreground" aria-label={`Rank ${rank}`}>
            {rank}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <PlayerName>{p.name}</PlayerName>
          {(isControl || isOut || p.isConnected === false) && (
            <span className="mt-1 flex flex-wrap gap-1">
              {isControl && (
                <Badge variant="default">
                  <FlagIcon aria-hidden /> Control
                </Badge>
              )}
              {isOut && <Badge variant="bad">Out this clue</Badge>}
              {p.isConnected === false && <Badge variant="warn">Offline</Badge>}
            </span>
          )}
        </span>
        <Button variant={p.boosts ? 'default' : boosting ? 'secondary' : 'outline'} className="gap-1 px-2" aria-label={`Boosts for ${p.name}`} aria-expanded={boosting} onClick={() => setBoosting(!boosting)}>
          {p.boosts && <BoostMark />} Boosts
        </Button>
        <span className={cn('shrink-0 font-display text-xl leading-none', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
      </div>
      <div className={cn('mt-1.5 grid grid-cols-3 gap-2', rank !== undefined && 'pl-8')}>
        <Button variant="outline" size="sm" aria-label={`Subtract $100 from ${p.name}`} onClick={() => updateScore(p.id, -100)}>
          <MinusIcon className="size-4" /> 100
        </Button>
        <Button variant="outline" size="sm" aria-label={`Add $100 to ${p.name}`} onClick={() => updateScore(p.id, 100)}>
          <PlusIcon className="size-4" /> 100
        </Button>
        <Button variant={editing ? 'secondary' : 'outline'} size="sm" aria-expanded={editing} aria-label={`Edit ${p.name}`} onClick={() => (editing ? close() : (setDraft(p.name), setEditing(true)))}>
          <PencilIcon className="size-4" /> Edit
        </Button>
      </div>
      {boosting && (
        <div className="mt-2 border-t pt-2">
          <BoostControls player={p} roomLockoutMs={gameState.earlyBuzzPenaltyDuration} update={updateBoosts} />
        </div>
      )}
      {editing && (
        <div className="mt-2 space-y-2 pl-8">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = draft.trim();
              if (name && name !== p.name) renamePlayer(p.id, name);
              close();
            }}
          >
            <Label htmlFor={`${uid}-name`} className="sr-only">
              Name for {p.name}
            </Label>
            <Input id={`${uid}-name`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={NAME_MAX} autoFocus />
            <Button type="submit" variant="secondary" disabled={!draft.trim()}>
              Save
            </Button>
          </form>
          {confirm ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirm(false)}>
                Keep player
              </Button>
              <Button variant="destructive" size="sm" onClick={() => removePlayer(p.id)}>
                Remove now
              </Button>
            </div>
          ) : (
            <Button variant="outline-destructive" size="sm" className="w-full" onClick={() => setConfirm(true)}>
              Remove {p.name.length > 18 ? 'player' : p.name} from the game
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** Every player, any number of them: search past six, join order or score order, quick corrections, rename, remove, add. */
export function ScoresSheet({ open, onOpenChange, container }: SheetProps) {
  const { gameState: g, addPlayer, notice, noticeTone, dismissNotice } = useGame();
  const [order, setOrder] = React.useState<'join' | 'score'>('join');
  const [query, setQuery] = React.useState('');
  const [name, setName] = React.useState('');
  const n = g.players.length;
  const q = query.trim().toLowerCase();
  const list = (order === 'score' ? sortedByScore(g.players) : g.players).filter((p) => p.name.toLowerCase().includes(q));
  const out = outIds(g);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} container={container} title="Players and scores" description={`${n} ${n === 1 ? 'player' : 'players'}. Changes apply immediately.`}>
      <div className="space-y-3 p-3">
        {notice && (
          <Notice tone={noticeTone} onDismiss={dismissNotice}>
            {notice}
          </Notice>
        )}
        {n > 1 && (
          <ToggleGroup type="single" value={order} onValueChange={(v) => v && setOrder(v as 'join' | 'score')} aria-label="Order" className="w-full">
            <ToggleGroupItem value="join">Join order</ToggleGroupItem>
            <ToggleGroupItem value="score">By score</ToggleGroupItem>
          </ToggleGroup>
        )}
        {n > 6 && (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a player" aria-label="Find a player" className="pl-10" />
          </div>
        )}
        <ul className="divide-y rounded-md border bg-studio-950">
          {n === 0 && <li className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No players yet. Share the game code or add one below.</li>}
          {n > 0 && list.length === 0 && <li className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No player matches “{query}”.</li>}
          {list.map((p) => (
            <PlayerRow key={p.id} p={p} rank={order === 'score' ? rankOf(g.players, p.id) : undefined} isControl={p.id === g.controlPlayerId} isOut={out.includes(p.id)} />
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            addPlayer(name.trim());
            setName('');
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a player" aria-label="New player name" maxLength={NAME_MAX} />
          <Button type="submit" variant="secondary" disabled={!name.trim()}>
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

export function InviteSheet(props: SheetProps) {
  const { gameState: g, updateSettings } = useGame();
  return (
    <Sheet {...props} title={`Invite to game ${g.gameId}`} description="Players can scan the QR code or enter the game code on the home screen.">
      <SettingRow label="Lock game" checked={g.locked} onChange={locked => updateSettings({ locked })}>
        Block new players. Existing players can still reconnect on their devices.
      </SettingRow>
      <div className="flex flex-col items-center gap-3 border-t p-4">
        {props.open && <RoomInvite hostLink />}
      </div>
    </Sheet>
  );
}

function PenaltyRow() {
  const { gameState: g, updateSettings } = useGame();
  const id = React.useId();
  const current = String(g.earlyBuzzPenaltyDuration / 1000);
  const [draft, setDraft] = React.useState(current);
  React.useEffect(() => setDraft(current), [current]);
  const n = Number(draft);
  const invalid = draft.trim() === '' || !Number.isFinite(n) || n < 0 || n > 30;
  const commit = () => {
    if (!invalid) updateSettings({ earlyBuzzPenaltyDuration: Math.round(n * 1000) });
    else setDraft(current);
  };
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-base tracking-[0.06em] text-foreground">
          Early-buzz lockout (seconds)
        </Label>
        <p id={`${id}-hint`} className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground">
          Standard lockout for early presses. Set 0 to turn it off. A player’s own lockout setting overrides this.
        </p>
      </div>
      <Input
        id={id}
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), undefined)}
        aria-describedby={`${id}-hint`}
        aria-invalid={invalid}
        className="w-20 shrink-0 text-right"
      />
    </div>
  );
}

export function MenuSheet({ open, onOpenChange, container }: SheetProps) {
  const { gameState: g, updateSettings, endRound, resetGame } = useGame();
  const root = useLibraryRoot();
  const [confirm, setConfirm] = React.useState(false);
  React.useEffect(() => {
    if (!open) setConfirm(false);
  }, [open]);
  const canEnd = g.phase === GamePhase.BOARD && g.categories.length > 0 && g.round !== 'FINAL_JEOPARDY';

  return (
    <Sheet open={open} onOpenChange={onOpenChange} container={container} title="Game menu" description={g.loadedGame ? `Hosting ${g.loadedGame.title}.` : 'Board settings and game actions.'}>
      <div className="divide-y">
        <section aria-label="How you play">
          <h3 className="px-4 pb-1 pt-3 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">How you play</h3>
          <div className="px-4 pb-3 pt-1">
            <RoomModeChoice phonesOnly={!!g.phonesOnly} onChange={(phonesOnly) => updateSettings({ phonesOnly })} />
          </div>
          {g.phonesOnly && (
            <SettingRow label="Let the player in control pick" checked={!!g.playerPicks} onChange={(playerPicks) => updateSettings({ playerPicks })}>
              Off by default, so you open every clue. When on, the player in control taps the next clue on their phone. You can still open any clue.
            </SettingRow>
          )}
        </section>
        <section aria-label="Board settings">
          <h3 className="px-4 pb-1 pt-3 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">{g.phonesOnly ? 'On the phones' : 'Audience board'}</h3>
          <SettingRow label={g.phonesOnly ? 'Show scores on phones' : 'Show scores on board'} checked={!!g.showScoresOnBoard} onChange={(v) => updateSettings({ showScoresOnBoard: v })}>
            {g.phonesOnly
              ? "Off by default. When on, every phone shows everyone's standings. Your own score always shows."
              : 'Off by default. When on, a score strip sits under the board and fits any number of players.'}
          </SettingRow>
          <SettingRow label="Show who's in control" checked={g.showControl !== false} onChange={(v) => updateSettings({ showControl: v })}>
            {g.phonesOnly ? 'Phones name the player who picks next. It never shows scores.' : 'A thin bar names the player who picks next. It never shows scores.'}
          </SettingRow>
        </section>
        <section aria-label="Buzzers">
          <h3 className="px-4 pb-1 pt-3 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">Buzzers</h3>
          <PenaltyRow />
        </section>
        <section aria-label="Game actions" className="space-y-2 px-3 py-2">
          <Button
            variant="outline"
            className="w-full"
            disabled={!canEnd}
            onClick={() => {
              endRound();
              onOpenChange(false);
            }}
          >
            End round now
          </Button>
          {confirm ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setConfirm(false)}>
                Keep playing
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  resetGame(true);
                  onOpenChange(false);
                }}
              >
                Reset now
              </Button>
            </div>
          ) : (
            <Button variant="outline-destructive" className="w-full" onClick={() => setConfirm(true)}>
              Reset game
            </Button>
          )}
          {confirm && <p className="text-[0.9375rem] leading-snug text-muted-foreground">Scores reset and the board clears, so you can pick another game. The same players stay in.</p>}
        </section>
        <section aria-label="Other screens" className="grid grid-cols-2 gap-2 px-3 py-2">
          <Button asChild variant="ghost">
            <Link to={`${root}/seasons`}>Browse games</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/">Home</Link>
          </Button>
          <Button asChild variant="ghost" className="col-span-2">
            <a href={`#/board/${g.gameId}`} target="_blank" rel="noreferrer">
              Audience board <ExternalLinkIcon />
            </a>
          </Button>
        </section>
        <section aria-label="About" className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2 text-muted-foreground">
          <h3 className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em]">About</h3>
          <p className="text-sm">Jeopardy Pro <VersionBadge /></p>
        </section>
      </div>
    </Sheet>
  );
}
