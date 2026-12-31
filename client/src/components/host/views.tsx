import * as React from 'react';
import { Link } from 'react-router-dom';
import { CheckIcon, FlagIcon, SearchIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { BoostMark } from '@/components/jeopardy/boosts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { useGame, useLibraryRoot } from '@/services/gameService';
import { GamePhase } from '@/types';
import type { GameState, Player } from '@/types';
import { buzzDelaySeconds, cluesLeft, ddMax, ddStep, finalClue, findActive, finalStep, hasAnswer, hasWager, nextRound, playerById, preFinalScore, rankOf, revealOrder, roundName, sortedByScore, usd } from '@/utils/game';
import { ActionBar, Body, ClueCard, FinalStepper, PlayerName, secs } from './parts';

/** Every panel below fills the column it is given: Body scrolls, ActionBar stays pinned to the bottom. */

/** Where the host's choices appear for the players: the TV, or every phone in a phones-only room. */
const shownOn = (g: GameState) => (g.phonesOnly ? 'every phone' : 'the TV');

/* ---------- No game loaded ---------- */

export function StartView() {
  const { gameState: g, startJeopardy } = useGame();
  const root = useLibraryRoot();
  return (
    <>
      <Body className="grid place-content-center">
        <div className="mx-auto max-w-md space-y-3 text-center">
          <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">No game loaded</h2>
          <p className="text-base leading-snug text-muted-foreground">
            Pick a game from the library to host it, or start a sample round to try the buzzers.{' '}
            {g.phonesOnly ? 'The players’ phones are waiting for you.' : 'The audience board is waiting for you.'}
          </p>
        </div>
      </Body>
      <ActionBar>
        <Button asChild size="xl" className="w-full">
          <Link to={`${root}/seasons`}>Browse games</Link>
        </Button>
        <Button variant="outline" className="w-full" onClick={startJeopardy}>
          Start a sample Jeopardy round
        </Button>
      </ActionBar>
    </>
  );
}

/* ---------- Pick a clue (phone) ---------- */

export function PickView({ slot = 'all' }: { slot?: 'all' | 'side' }) {
  const { gameState: g, openClue, endRound } = useGame();
  const control = playerById(g, g.controlPlayerId);
  const left = cluesLeft(g);
  const playersPick = !!g.phonesOnly && !!g.playerPicks;
  return (
    <>
      <Body className="space-y-4 py-4">
        <p className="text-[0.9375rem] leading-snug text-muted-foreground">
          {control && (g.showControl !== false || playersPick) ? (
            <>
              <strong className="text-foreground">{control.name}</strong> has control.{' '}
              {playersPick ? 'They tap the clue on their phone. You can open any clue too.' : slot === 'side' ? 'Select the clue they choose on the board.' : 'Tap the clue they choose.'}
            </>
          ) : playersPick ? (
            'Nobody is in control yet, so you open the next clue. After a correct answer, that player taps the clue on their phone.'
          ) : slot === 'side' ? (
            'Select the clue the first player chooses on the board.'
          ) : (
            'Tap the clue the first player chooses.'
          )}
        </p>
        {slot === 'all' &&
          g.categories.map((c) => (
          <section key={c.id} aria-label={c.title}>
            <h2 className="mb-1.5 line-clamp-2 font-ui text-base font-bold uppercase leading-tight tracking-[0.06em] text-studio-200">{c.title}</h2>
            {c.comment && <p className="mb-1.5 line-clamp-2 text-[0.9375rem] leading-snug text-muted-foreground">{c.comment}</p>}
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(1, c.clues.length)}, minmax(0, 1fr))` }}>
              {c.clues.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  disabled={k.isCompleted}
                  onClick={() => openClue(k.id)}
                  aria-label={k.isCompleted ? `${c.title} ${k.value}, played` : `${c.title} ${k.value}${k.isDailyDouble ? ', Daily Double' : ''}`}
                  className={cn(
                    'relative h-12 cursor-pointer rounded-sm border-2 font-display text-[1.0625rem] leading-none transition-[transform,filter] active:translate-y-px',
                    k.isCompleted ? 'cursor-default border-transparent bg-studio-900 text-studio-400' : 'border-studio-500 bg-board-cell text-gold text-shadow-hard hover:brightness-125',
                  )}
                >
                  {k.isCompleted ? '·' : k.value}
                  {k.isDailyDouble && !k.isCompleted && <span className="absolute -right-1 -top-2 rounded-sm bg-dd px-1 font-ui text-[0.8125rem] font-bold leading-4 text-white">DD</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </Body>
      <ActionBar note={`${left} ${left === 1 ? 'clue' : 'clues'} left on the board.`}>
        <Button variant={left === 0 ? 'default' : 'outline'} size={left === 0 ? 'xl' : 'default'} className="w-full" onClick={endRound}>
          {left === 0 ? `End ${roundName(g.round)}` : 'End round early'}
        </Button>
      </ActionBar>
    </>
  );
}

/* ---------- A regular clue ---------- */

export function ClueView() {
  const { gameState: g, armBuzzers, handleJudgment, cancelBuzz, skipClue, returnToBoard } = useGame();
  const found = findActive(g);
  const active = playerById(g, g.activePlayerId);
  if (!found) return null;
  const { clue, category } = found;
  const missedIds = g.missedPlayerIds ?? [];
  const missed = missedIds.map((id) => playerById(g, id)?.name).filter(Boolean);
  // One attempt per clue: after a miss, only players who have not tried can buzz
  const left = g.players.filter((p) => p.id !== g.activePlayerId && !missedIds.includes(p.id)).length;
  const allTried = g.players.length > 0 && g.players.every((p) => missedIds.includes(p.id));
  const delay = buzzDelaySeconds(g);

  return (
    <>
      <Body>
        {active && (
          <section className="rounded-md border-2 border-primary bg-studio-800 p-4" aria-label="First to buzz">
            <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">{missedIds.length ? 'Buzzed in' : 'First to buzz'}</p>
            <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{active.boosts && <BoostMark />} {active.name}</p>
            {delay !== null && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{secs(delay)} after the buzzers opened</p>}
          </section>
        )}
        {!active && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {allTried ? <Badge variant="bad">Everyone tried</Badge> : g.buzzersOpen ? <Badge variant="ok">Buzzers open</Badge> : <Badge variant="wait">Buzzers closed</Badge>}
            <span className="text-[0.9375rem] text-muted-foreground">
              {allTried
                ? 'Every player has had their one try. Read the response and finish the clue.'
                : g.buzzersOpen
                  ? 'Waiting for a buzz.'
                  : g.players.length === 0
                    ? 'No players yet. Add players from the scores.'
                    : 'Read the clue aloud, then open the buzzers.'}
            </span>
          </p>
        )}
        {missed.length > 0 && <p className="text-[0.9375rem] leading-snug text-muted-foreground">Out this clue: {missed.join(', ')}</p>}
        <ClueCard category={category.title} value={usd(clue.value)} text={clue.question} answer={clue.answer} media={clue.media} />
      </Body>
      {active ? (
        <ActionBar
          note={
            <>
              Correct adds {usd(clue.value)} and gives {active.name} control. Incorrect subtracts {usd(g.incorrectCost ?? clue.value)}
              {left > 0
                ? ` and re-opens the buzzers for the ${left === 1 ? 'one player' : `${left} players`} who ${left === 1 ? 'has' : 'have'} not tried.`
                : g.players.length > 1
                  ? '. Everyone else has already tried.'
                  : '. No one else can buzz.'}
            </>
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <Button size="xl" variant="destructive" onClick={() => handleJudgment(false)}>
              Incorrect
            </Button>
            <Button size="xl" variant="correct" onClick={() => handleJudgment(true)}>
              Correct
            </Button>
          </div>
          <Button variant="ghost" className="w-full" onClick={cancelBuzz}>
            Cancel buzz
          </Button>
        </ActionBar>
      ) : g.buzzersOpen ? (
        <ActionBar note={allTried ? undefined : 'Buzzers stay open until someone buzzes.'}>
          <Button size="xl" variant={allTried ? 'default' : 'outline-destructive'} className="w-full" onClick={skipClue}>
            {missedIds.length ? 'Finish clue' : 'Skip clue'}
          </Button>
        </ActionBar>
      ) : (
        <ActionBar>
          <Button size="xl" className="w-full" disabled={g.players.length === 0} onClick={armBuzzers}>
            Open buzzers
          </Button>
          {missedIds.length === 0 ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={returnToBoard}>
                Back to board
              </Button>
              <Button variant="outline-destructive" onClick={skipClue}>
                Skip clue
              </Button>
            </div>
          ) : (
            <Button variant="outline-destructive" className="w-full" onClick={skipClue}>
              Finish clue
            </Button>
          )}
        </ActionBar>
      )}
    </>
  );
}

/* ---------- Daily Double ---------- */

function PlayerPicker({ g, value, onChange }: { g: GameState; value: string | null; onChange: (id: string) => void }) {
  const [q, setQ] = React.useState('');
  const sorted = [...g.players].sort((a, b) => Number(b.id === g.controlPlayerId) - Number(a.id === g.controlPlayerId));
  const list = sorted.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-2">
      {g.players.length > 6 && (
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player" aria-label="Find a player" className="pl-10" />
        </div>
      )}
      <div role="radiogroup" aria-label="Player who found the Daily Double" className="divide-y rounded-md border bg-studio-900">
        {list.map((p) => {
          const on = p.id === value;
          const control = p.id === g.controlPlayerId && g.showControl !== false;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(p.id)}
              className={cn('flex min-h-14 w-full cursor-pointer items-center gap-3 px-3 py-2 text-left transition-colors first:rounded-t-md last:rounded-b-md hover:bg-studio-800', on && 'bg-studio-800 shadow-[inset_0_0_0_2px_var(--color-gold-bright)]')}
            >
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>{on && <CheckIcon className="size-4" aria-hidden />}</span>
              <span className="min-w-0 flex-1">
                <PlayerName className="block">{p.name}</PlayerName>
                {control && (
                  <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] font-semibold text-gold-bright">
                    <FlagIcon className="size-3.5" aria-hidden /> Has control
                  </span>
                )}
              </span>
              <span className={cn('shrink-0 font-display text-lg', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
            </button>
          );
        })}
        {list.length === 0 && <p className="px-3 py-4 text-[0.9375rem] text-muted-foreground">{g.players.length === 0 ? 'No players yet.' : `No player matches “${q}”.`}</p>}
      </div>
    </div>
  );
}

export function DailyDoubleView() {
  const { gameState: g, setDailyDoubleConfig, resolveDailyDouble, skipClue, returnToBoard } = useGame();
  const found = findActive(g);
  const player = playerById(g, g.dailyDoublePlayerId);
  const step = player ? ddStep(g) : 'select';
  const [pick, setPick] = React.useState<string | null>(g.dailyDoublePlayerId ?? g.controlPlayerId ?? g.players[0]?.id ?? null);
  const [draft, setDraft] = React.useState(g.dailyDoubleWager != null ? String(g.dailyDoubleWager) : '');
  // The host types the wager: chosen with "Enter wager for them", or forced when the player's device is offline
  const [manual, setManual] = React.useState(false);
  const uid = React.useId();

  if (!found) return null;
  const { clue, category } = found;

  if (step === 'select') {
    const chosen = playerById(g, pick) ?? null;
    return (
      <>
        <Body>
          <div>
            <Badge variant="dd">Daily Double</Badge>
            <h2 className="mt-2 font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">Who found it?</h2>
            <p className="mt-2 text-base leading-snug text-muted-foreground">Only that player answers. They enter their wager on their phone. The player in control is selected.</p>
          </div>
          <PlayerPicker g={g} value={pick} onChange={setPick} />
        </Body>
        <ActionBar>
          <Button size="xl" className="w-full" disabled={!chosen} onClick={() => chosen && setDailyDoubleConfig(chosen.id, null)}>
            Continue
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={returnToBoard}>
              Back to board
            </Button>
            <Button variant="outline-destructive" onClick={skipClue}>
              Skip clue
            </Button>
          </div>
        </ActionBar>
      </>
    );
  }

  if (!player) return null;
  const max = ddMax(g, player);
  const half = Math.max(5, Math.floor(max / 2 / 5) * 5);
  const n = Number(draft);
  const invalid = draft === '' || !Number.isFinite(n) || n < 5 || n > max;
  const error = draft === '' ? undefined : n > max ? `The most ${player.name} can wager is ${usd(max)}.` : n < 5 ? 'The minimum wager is $5.' : undefined;
  const wager = g.dailyDoubleWager ?? 0;

  if (step === 'wager') {
    const sent = g.dailyDoubleSubmittedWager ?? null;
    const online = player.isConnected !== false;
    const typing = manual || !online;
    const others = (
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => setDailyDoubleConfig(null, null)}>
          Change player
        </Button>
        <Button variant="outline-destructive" onClick={skipClue}>
          Skip clue
        </Button>
      </div>
    );
    const label = 'font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground';
    return (
      <>
        <Body>
          <div>
            <Badge variant="dd">Daily Double</Badge>
            <h2 className="mt-2 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{player.name}</h2>
            <p className="mt-2 text-base leading-snug text-muted-foreground">
              Score {usd(player.score)}. Can wager $5 to <strong className="text-foreground">{usd(max)}</strong>. The clue stays hidden from {g.phonesOnly ? 'every phone' : 'the audience'} until you show it.
            </p>
          </div>
          {!typing && sent !== null && (
            <section className="rounded-md border-2 border-primary bg-studio-800 p-4" aria-label="Wager from their phone">
              <p className="flex items-center justify-between gap-3">
                <span className={label}>Locked on their phone</span>
                <Badge variant="ok">
                  <CheckIcon aria-hidden /> Locked
                </Badge>
              </p>
              <p className="mt-2 font-display text-5xl leading-none text-gold-bright text-shadow-hard" aria-live="polite">
                {usd(sent)}
              </p>
              <p className="mt-2 text-[0.9375rem] leading-snug text-muted-foreground">They can change it until you show the clue.</p>
            </section>
          )}
          {!typing && sent === null && (
            <section className="rounded-md border bg-studio-900 p-4" aria-label="Waiting for their wager">
              <p className="flex items-center justify-between gap-3">
                <span className={label}>Waiting for their phone</span>
                <Badge variant="wait">Waiting</Badge>
              </p>
              <p className="mt-2 text-base leading-snug" aria-live="polite">
                <span className="font-semibold">{player.name}</span> is entering a wager on their phone. It shows here as soon as they lock it.
              </p>
            </section>
          )}
          {typing && (
            <>
              {online ? (
                <p className="text-[0.9375rem] leading-snug text-muted-foreground">
                  Ask for the wager and enter it here. This replaces anything sent from their phone{sent !== null ? ` (${usd(sent)} is locked there now)` : ''}.
                </p>
              ) : (
                <p className="flex flex-wrap items-center gap-2">
                  <Badge variant="warn">Offline</Badge>
                  <span className="text-[0.9375rem] leading-snug text-muted-foreground">Their phone is not connected. Ask for the wager and enter it here.</span>
                </p>
              )}
              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-wager`}>Wager</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xl text-muted-foreground" aria-hidden>
                    $
                  </span>
                  <Input id={`${uid}-wager`} inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))} aria-invalid={!!error} aria-describedby={`${uid}-msg`} className="h-14 pl-8 text-right font-display text-2xl" />
                </div>
                <p id={`${uid}-msg`} className={cn('min-h-5 text-[0.9375rem]', error ? 'text-bad' : 'text-muted-foreground')}>
                  {error ?? `Between $5 and ${usd(max)}.`}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="outline" onClick={() => setDraft('5')}>
                  Min
                </Button>
                <Button variant="outline" onClick={() => setDraft(String(half))}>
                  Half
                </Button>
                <Button variant="outline" onClick={() => setDraft(String(max))}>
                  All in
                </Button>
              </div>
            </>
          )}
        </Body>
        {typing ? (
          <ActionBar>
            <Button size="xl" className="w-full" disabled={invalid} onClick={() => setDailyDoubleConfig(player.id, n)}>
              {invalid ? 'Show clue' : `Show clue · ${usd(n)}`}
            </Button>
            {others}
            {online && (
              <Button variant="ghost" className="w-full" onClick={() => setManual(false)}>
                Wait for their phone instead
              </Button>
            )}
          </ActionBar>
        ) : sent !== null ? (
          <ActionBar>
            <Button size="xl" className="w-full" onClick={() => setDailyDoubleConfig(player.id, sent)}>
              Show clue · {usd(sent)}
            </Button>
            {others}
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setDraft(String(sent));
                setManual(true);
              }}
            >
              Enter a different wager
            </Button>
          </ActionBar>
        ) : (
          <ActionBar note="If their phone is not working, ask for the wager and enter it yourself.">
            <Button size="xl" variant="outline" className="w-full" onClick={() => setManual(true)}>
              Enter wager for them
            </Button>
            {others}
          </ActionBar>
        )}
      </>
    );
  }

  return (
    <>
      <Body>
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant="dd">Daily Double</Badge>
          <span className="text-[0.9375rem] text-muted-foreground">
            {player.name} wagered {usd(wager)}
          </span>
        </p>
        <ClueCard category={category.title} value={`Wager ${usd(wager)}`} text={clue.question} answer={clue.answer} media={clue.media} />
      </Body>
      <ActionBar note={`Correct adds ${usd(wager)} and keeps control with ${player.name}. Incorrect subtracts it.`}>
        <div className="grid grid-cols-2 gap-2">
          <Button size="xl" variant="destructive" onClick={() => resolveDailyDouble(false)}>
            Incorrect
          </Button>
          <Button size="xl" variant="correct" onClick={() => resolveDailyDouble(true)}>
            Correct
          </Button>
        </div>
      </ActionBar>
    </>
  );
}

/* ---------- Standings, shared by the round break and game over ---------- */

export function StandingsList({ players, limit, cols = 1 }: { players: Player[]; limit?: number; cols?: 1 | 2 }) {
  const ranked = sortedByScore(players);
  const shown = limit ? ranked.slice(0, limit) : ranked;
  return (
    <ol className={cn('divide-y rounded-md border bg-studio-900', cols === 2 && 'grid grid-cols-2 divide-y-0 gap-x-px')} aria-label="Standings">
      {shown.map((p) => (
        <li key={p.id} className={cn('flex min-h-12 items-center gap-3 px-3 py-2', cols === 2 && 'border-b')}>
          <span className="w-6 shrink-0 text-right font-display text-lg text-muted-foreground">{rankOf(players, p.id)}</span>
          <PlayerName className="flex-1">{p.name}</PlayerName>
          <span className={cn('shrink-0 font-display text-xl', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- End of a round ---------- */

type Slot = 'all' | 'main' | 'side';

export function RoundEndView({ onScores, slot = 'all' }: { onScores?: () => void; slot?: Slot }) {
  const { gameState: g, continueFromRoundEnd, backToBoardFromRoundEnd } = useGame();
  const upcoming = nextRound(g);
  const next = upcoming ? `Start ${roundName(upcoming)}` : 'End the game';
  const left = cluesLeft(g);
  const info = (
    <div>
      <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">End of {roundName(g.round)}</h2>
      <p className="mt-2 text-base leading-snug text-muted-foreground">
        {g.phonesOnly
          ? g.showScoresOnBoard
            ? 'The standings are on every phone.'
            : 'Every phone shows a round break. Players see only their own score.'
          : g.showScoresOnBoard
            ? 'The standings are on the TV.'
            : 'The TV shows a round break. Scores are hidden from the audience.'}
      </p>
    </div>
  );
  if (slot === 'main') {
    return (
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
        {info}
        <StandingsList players={g.players} cols={g.players.length > 6 ? 2 : 1} />
      </div>
    );
  }
  return (
    <>
      <Body>
        {slot === 'side' ? <p className="text-base leading-snug text-muted-foreground">The standings are on the left. Start the next round when you are ready.</p> : info}
        {slot === 'all' && (
          <>
            <StandingsList players={g.players} limit={5} />
            {g.players.length > 5 && onScores && (
              <Button variant="outline" className="w-full" onClick={onScores}>
                See all {g.players.length} scores
              </Button>
            )}
          </>
        )}
      </Body>
      <ActionBar note={left > 0 ? `${left} ${left === 1 ? 'clue is' : 'clues are'} still on the board. Go back to play ${left === 1 ? 'it' : 'them'}.` : undefined}>
        <Button size="xl" className="w-full" onClick={continueFromRoundEnd}>
          {next}
        </Button>
        <Button variant="outline" className="w-full" onClick={backToBoardFromRoundEnd}>
          Back to board
        </Button>
      </ActionBar>
    </>
  );
}

/* ---------- Final Jeopardy ---------- */

function FinalFrame({ slot, step, info, main, list, side, bar }: { slot: Slot; step: 0 | 1 | 2 | 3 | 4; info: React.ReactNode; main?: React.ReactNode; list?: React.ReactNode; side?: React.ReactNode; bar: React.ReactNode }) {
  if (slot === 'main') {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-6xl items-start gap-6 2xl:grid-cols-2">
          <div className="space-y-4">{main ?? info}</div>
          {list && <div className="space-y-4">{list}</div>}
        </div>
      </div>
    );
  }
  return (
    <>
      <FinalStepper step={step} />
      <Body className="space-y-4">{slot === 'side' ? (side ?? info) : (<>{info}{list}</>)}</Body>
      {bar}
    </>
  );
}

function ProgressLine({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
        <span>{label}</span>
        <span aria-live="polite">
          {done} of {total}
        </span>
      </div>
      <Progress value={(done / Math.max(1, total)) * 100} aria-label={`${done} of ${total} ${label.toLowerCase()}`} />
    </div>
  );
}

function FinalWagersView({ slot }: { slot: Slot }) {
  const { gameState: g, openClue, endGame } = useGame();
  const fj = finalClue(g);
  const locked = g.players.filter(hasWager).length;
  const missing = g.players.length - locked;
  const list = [...g.players].sort((a, b) => Number(hasWager(a)) - Number(hasWager(b)));
  const info = (
    <>
      <div>
        <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">Collect wagers</h2>
        <p className="mt-2 text-base leading-snug text-muted-foreground">
          The category is on {shownOn(g)}{fj ? `: ${fj.category.title}` : ''}. Players enter wagers on their own devices.
        </p>
      </div>
      {slot === 'main' && fj && <ClueCard category={fj.category.title} text={fj.clue.question} answer={fj.clue.answer} media={fj.clue.media} />}
      <ProgressLine label="Wagers locked" done={locked} total={g.players.length} />
    </>
  );
  const rows = (
    <ul className="divide-y rounded-md border bg-studio-900" aria-label="Wager status">
      {list.map((p) => (
        <li key={p.id} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
          <span className="min-w-0">
            <PlayerName className="block">{p.name}</PlayerName>
            <span className="block text-[0.9375rem] text-muted-foreground">
              Score {usd(p.score)}
              {p.score <= 0 ? ' · plays for $0' : ''}
            </span>
          </span>
          {hasWager(p) ? (
            <span className="flex shrink-0 items-center gap-2">
              <span className="font-display text-lg text-gold-bright">{usd(p.wager ?? 0)}</span>
              <Badge variant="ok">
                <CheckIcon aria-hidden /> Locked
              </Badge>
            </span>
          ) : (
            <Badge variant="wait">Waiting</Badge>
          )}
        </li>
      ))}
      {g.players.length === 0 && <li className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No players yet.</li>}
    </ul>
  );
  return (
    <FinalFrame
      slot={slot}
      step={0}
      info={info}
      list={rows}
      side={
        <>
          {info}
          <p className="text-[0.9375rem] leading-snug text-muted-foreground">Each player's wager appears in the list on the left as they lock it in.</p>
        </>
      }
      bar={
        <ActionBar note={!fj ? 'This game has no Final Jeopardy clue. You can end the game here.' : missing > 0 ? `${missing} ${missing === 1 ? 'player has' : 'players have'} not locked a wager and will play for $0.` : 'Every wager is in.'}>
          {fj ? (
            <Button size="xl" className="w-full" onClick={() => openClue(fj.clue.id)}>
              {missing > 0 ? 'Show clue anyway' : 'Show clue'}
            </Button>
          ) : (
            <Button size="xl" className="w-full" onClick={endGame}>
              End game
            </Button>
          )}
        </ActionBar>
      }
    />
  );
}

function FinalClueView({ slot }: { slot: Slot }) {
  const { gameState: g, setFinalRevealPhase, revealPlayerFinal } = useGame();
  const fj = finalClue(g);
  const answered = g.players.filter(hasAnswer).length;
  const first = revealOrder(g.players)[0];
  const info = (
    <>
      {fj && <ClueCard category={fj.category.title} text={fj.clue.question} answer={fj.clue.answer} media={fj.clue.media} />}
      <ProgressLine label="Answers in" done={answered} total={g.players.length} />
    </>
  );
  const rows = (
    <ul className="divide-y rounded-md border bg-studio-900" aria-label="Answer status">
      {[...g.players]
        .sort((a, b) => Number(hasAnswer(a)) - Number(hasAnswer(b)))
        .map((p) => (
          <li key={p.id} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
            <PlayerName>{p.name}</PlayerName>
            {hasAnswer(p) ? (
              <Badge variant="ok">
                <CheckIcon aria-hidden /> Answered
              </Badge>
            ) : (
              <Badge variant="wait">Writing…</Badge>
            )}
          </li>
        ))}
    </ul>
  );
  return (
    <FinalFrame
      slot={slot}
      step={1}
      info={info}
      list={rows}
      side={
        <>
          <ProgressLine label="Answers in" done={answered} total={g.players.length} />
          <p className="text-[0.9375rem] leading-snug text-muted-foreground">The clue and response are on the left. Each player's status is listed beside them.</p>
        </>
      }
      bar={
        <ActionBar note={`Everyone sees the clue on ${shownOn(g)}. Move on when the answers are in; missing answers show as no response.`}>
          <Button
            size="xl"
            className="w-full"
            onClick={() => {
              setFinalRevealPhase();
              if (first) revealPlayerFinal(first.id);
            }}
          >
            Reveal answers
          </Button>
        </ActionBar>
      }
    />
  );
}

function Delta({ p }: { p: Player }) {
  const w = p.wager ?? 0;
  if (w === 0) return <span className="font-display text-lg text-muted-foreground">$0</span>;
  const right = p.finalAnswerCorrect === true;
  return (
    <span className={cn('font-display text-lg', right ? 'text-correct-bright' : 'text-incorrect-bright')}>
      {right ? '+' : '-'}
      {usd(w)}
    </span>
  );
}

function FinalRevealView({ slot }: { slot: Slot }) {
  const { gameState: g, handleJudgment, revealPlayerFinal, endGame } = useGame();
  const fj = finalClue(g);
  const order = revealOrder(g.players);
  const judged = order.filter((p) => p.isFinalAnswerJudged).length;
  const active = playerById(g, g.activePlayerId);
  const upNext = order.find((p) => !p.isFinalAnswerJudged && p.id !== active?.id);
  const done = judged === order.length;
  const activeCard = active && (
    <section className="rounded-md border-2 border-primary bg-studio-800 p-4" aria-label={`On ${shownOn(g)} now`}>
      <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">On {shownOn(g)} now</p>
      <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{active.name}</p>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        Score {usd(preFinalScore(active))} · Wager {usd(active.wager ?? 0)}
      </p>
      <p className="mt-3 font-clue text-xl font-bold [overflow-wrap:anywhere]">{active.finalAnswer?.trim() ? active.finalAnswer : <span className="text-muted-foreground">No response</span>}</p>
      {fj && (
        <p className="mt-3 border-t pt-3">
          <span className="block font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">Response · host only</span>
          <span className="mt-0.5 block font-clue text-lg font-bold text-gold-bright [overflow-wrap:anywhere]">{fj.clue.answer}</span>
        </p>
      )}
      {active.isFinalAnswerJudged && (
        <p className="mt-3 flex items-center justify-between border-t pt-3">
          <Badge variant={active.finalAnswerCorrect ? 'ok' : 'bad'}>{active.finalAnswerCorrect ? 'Correct' : 'Incorrect'}</Badge>
          <span className="flex items-baseline gap-2">
            <Delta p={active} />
            <span className="font-display text-2xl text-white">{usd(active.score)}</span>
          </span>
        </p>
      )}
    </section>
  );
  const info = (
    <>
      <p className="flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
        <span>Judged</span>
        <span aria-live="polite">
          {judged} of {order.length}
        </span>
      </p>
      {activeCard}
    </>
  );
  const rows = (
    <div>
      <h3 className="mb-1.5 font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Reveal order, lowest score first</h3>
      <ul className="divide-y rounded-md border bg-studio-900">
        {order.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={!!p.isFinalAnswerJudged || p.id === active?.id}
              onClick={() => revealPlayerFinal(p.id)}
              aria-label={`${p.name}${p.isFinalAnswerJudged ? ', judged' : p.id === active?.id ? `, on ${shownOn(g)}` : `, show on ${shownOn(g)}`}`}
              className={cn('flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors', !p.isFinalAnswerJudged && p.id !== active?.id && 'cursor-pointer hover:bg-studio-800', p.id === active?.id && 'bg-studio-800')}
            >
              <PlayerName>{p.name}</PlayerName>
              {p.isFinalAnswerJudged ? (
                <span className="flex shrink-0 items-center gap-2">
                  <Delta p={p} />
                  <CheckIcon className="size-5 text-ok" aria-hidden />
                </span>
              ) : p.id === active?.id ? (
                <Badge>{g.phonesOnly ? 'On phones' : 'On TV'}</Badge>
              ) : p.id === upNext?.id ? (
                <Badge variant="outline">Up next</Badge>
              ) : (
                <Badge variant="wait">Waiting</Badge>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <FinalFrame
      slot={slot}
      step={2}
      info={info}
      main={fj ? <ClueCard category={fj.category.title} text={fj.clue.question} answer={fj.clue.answer} media={fj.clue.media} /> : undefined}
      list={rows}
      side={
        <>
          <p className="flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
            <span>Judged</span>
            <span aria-live="polite">
              {judged} of {order.length}
            </span>
          </p>
          {activeCard ?? <p className="text-[0.9375rem] leading-snug text-muted-foreground">Pick a player from the list to put their response on {shownOn(g)}.</p>}
        </>
      }
      bar={
        active && !active.isFinalAnswerJudged ? (
          <ActionBar note={`Correct adds ${usd(active.wager ?? 0)}. Incorrect subtracts it.`}>
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" variant="destructive" onClick={() => handleJudgment(false)}>
                Incorrect
              </Button>
              <Button size="xl" variant="correct" onClick={() => handleJudgment(true)}>
                Correct
              </Button>
            </div>
          </ActionBar>
        ) : done ? (
          <ActionBar note="Every answer is judged.">
            <Button size="xl" className="w-full" onClick={endGame}>
              Show final scores
            </Button>
          </ActionBar>
        ) : (
          <ActionBar note={active ? `The verdict is on ${shownOn(g)}.` : `Choose who goes on ${shownOn(g)} next.`}>
            <Button size="xl" className="w-full" disabled={!upNext} onClick={() => upNext && revealPlayerFinal(upNext.id)}>
              Reveal next{upNext ? `: ${upNext.name}` : ''}
            </Button>
          </ActionBar>
        )
      }
    />
  );
}

/** The Final Jeopardy panel for whichever of its four steps the game is on. `slot` picks the phone column or the large-screen halves. */
export function FinalPanel({ slot = 'all' }: { slot?: Slot }) {
  const { gameState: g } = useGame();
  switch (finalStep(g)) {
    case 'wagers':
      return <FinalWagersView slot={slot} />;
    case 'clue':
      return <FinalClueView slot={slot} />;
    case 'reveal':
      return <FinalRevealView slot={slot} />;
    default:
      return null;
  }
}

/* ---------- Game over ---------- */

export function GameOverView({ slot = 'all' }: { slot?: Slot }) {
  const { gameState: g, resetGame } = useGame();
  const ranked = sortedByScore(g.players);
  const lead = ranked[0]?.score;
  const winners = ranked.filter((p) => p.score === lead);
  const winnerCard = ranked.length > 0 && (
    <section className="rounded-md border-2 border-primary bg-studio-800 p-4 text-center">
      <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">{winners.length > 1 ? `${winners.length}-way tie` : 'Winner'}</p>
      <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{winners.map((w) => w.name).join(' & ')}</p>
      <p className="mt-1 font-display text-2xl text-white">{usd(lead ?? 0)}</p>
    </section>
  );
  const bar = (
    <ActionBar note="Starts a new game with the same players. Scores reset.">
      <Button size="xl" className="w-full" onClick={() => resetGame(true)}>
        Start new game
      </Button>
    </ActionBar>
  );
  if (slot === 'main') {
    return (
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
        {winnerCard}
        <StandingsList players={g.players} cols={g.players.length > 6 ? 2 : 1} />
      </div>
    );
  }
  return (
    <>
      {finalStepIsFinal(g) && <FinalStepper step={4} />}
      <Body>
        {slot === 'side' ? <p className="text-base leading-snug text-muted-foreground">The game is over. The final standings are on the left.</p> : winnerCard}
        {slot === 'all' && <StandingsList players={g.players} />}
      </Body>
      {bar}
    </>
  );
}

const finalStepIsFinal = (g: GameState) => g.phase === GamePhase.GAME_OVER && g.round === 'FINAL_JEOPARDY';
