import * as React from 'react';
import { CheckIcon, FlagIcon, SearchIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { FINAL } from '@/game/data';
import { activeCategory, activeClue, cluesLeft, ddMax, playerById, revealOrder, sortedByScore, usd, type Game, type Player } from '@/game/engine';
import { useGame } from '@/game/store';
import { ActionBar, Body, ClueCard, FinalStepper, Notice, roundTitle, secs } from './parts';

/* ---------- Pick a clue ---------- */

export function PickView() {
  const { game: g, dispatch } = useGame();
  const control = playerById(g, g.controlId);
  const left = cluesLeft(g);
  return (
    <>
      <Body className="space-y-4 py-4">
        {g.notice && <Notice>{g.notice}</Notice>}
        <p className="text-[0.9375rem] leading-snug text-muted-foreground">
          {control ? (
            <>
              <strong className="text-foreground">{control.name}</strong> has control. Tap the clue they choose.
            </>
          ) : (
            'Tap the clue the first player chooses.'
          )}
        </p>
        {g.categories.map((c) => (
          <section key={c.id} aria-label={c.title}>
            <h2 className="mb-1.5 line-clamp-2 font-ui text-base font-bold uppercase leading-tight tracking-[0.06em] text-studio-200">{c.title}</h2>
            <div className="grid grid-cols-5 gap-1.5">
              {c.clues.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  disabled={k.done}
                  onClick={() => dispatch({ type: 'openClue', clueId: k.id })}
                  aria-label={k.done ? `${c.title} ${k.value}, played` : `${c.title} ${k.value}${k.dd ? ', Daily Double' : ''}`}
                  className={cn(
                    'relative h-12 cursor-pointer rounded-sm border-2 font-display text-[1.0625rem] leading-none transition-[transform,filter] active:translate-y-px',
                    k.done ? 'cursor-default border-transparent bg-studio-900 text-studio-400' : 'border-studio-500 bg-board-cell text-gold text-shadow-hard hover:brightness-125',
                  )}
                >
                  {k.done ? '·' : k.value}
                  {k.dd && !k.done && <span className="absolute -right-1 -top-2 rounded-sm bg-dd px-1 font-ui text-[0.8125rem] font-bold leading-4 text-white">DD</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </Body>
      <ActionBar note={`${left} ${left === 1 ? 'clue' : 'clues'} left on the board.`}>
        <Button variant="outline" className="w-full" onClick={() => dispatch({ type: 'endRound' })}>
          End round early
        </Button>
      </ActionBar>
    </>
  );
}

/* ---------- A regular clue ---------- */

export function ClueView() {
  const { game: g, dispatch } = useGame();
  const clue = activeClue(g);
  const cat = activeCategory(g);
  const active = playerById(g, g.activePlayerId);
  if (!clue || !cat) return null;
  const eligible = g.players.filter((p) => p.connected && !g.attempted.includes(p.id) && p.id !== g.activePlayerId);
  const others = g.buzzes.slice(1);
  const first = g.buzzes[0];
  const missed = g.attempted.map((id) => playerById(g, id)?.name).filter(Boolean);

  return (
    <>
      <Body>
        {active && (
          <section className="rounded-md border-2 border-primary bg-studio-800 p-4" aria-label="First to buzz">
            <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">{g.attempted.length ? 'Buzzed in' : 'First to buzz'}</p>
            <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{active.name}</p>
            {first && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{secs(first.ms)} after the buzzers opened</p>}
            {others.length > 0 && (
              <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                Also buzzed:{' '}
                {others
                  .slice(0, 3)
                  .map((b) => `${playerById(g, b.playerId)?.name} +${b.ms - (first?.ms ?? 0)} ms`)
                  .join(', ')}
                {others.length > 3 && `, +${others.length - 3} more`}
              </p>
            )}
          </section>
        )}
        {!active && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {g.buzzersOpen ? <Badge variant="ok">Buzzers open</Badge> : <Badge variant="wait">Buzzers closed</Badge>}
            <span className="text-[0.9375rem] text-muted-foreground">
              {g.buzzersOpen ? `Waiting for a buzz. ${eligible.length} can buzz.` : eligible.length ? 'Read the clue aloud, then open the buzzers.' : 'Nobody is left to buzz.'}
            </span>
          </p>
        )}
        {missed.length > 0 && <p className="text-[0.9375rem] leading-snug text-muted-foreground">Missed: {missed.join(', ')}</p>}
        <ClueCard category={cat.title} value={usd(clue.value)} text={clue.question} answer={clue.answer} media={clue.media} />
      </Body>
      {active ? (
        <ActionBar
          note={
            <>
              Correct adds {usd(clue.value)} and gives {active.name} control. Incorrect subtracts {usd(clue.value)}
              {eligible.length ? ` and re-opens the buzzers for ${eligible.length === 1 ? 'the other player' : `the other ${eligible.length}`}.` : '. No one else can buzz.'}
            </>
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <Button size="xl" variant="destructive" onClick={() => dispatch({ type: 'judge', correct: false, now: Date.now() })}>
              Incorrect
            </Button>
            <Button size="xl" variant="correct" onClick={() => dispatch({ type: 'judge', correct: true, now: Date.now() })}>
              Correct
            </Button>
          </div>
          <Button variant="ghost" className="w-full" onClick={() => dispatch({ type: 'cancelBuzz', now: Date.now() })}>
            Cancel buzz
          </Button>
        </ActionBar>
      ) : g.buzzersOpen ? (
        <ActionBar>
          <Button size="xl" variant="secondary" className="w-full" onClick={() => dispatch({ type: 'closeBuzzers' })}>
            Close buzzers
          </Button>
          <Button variant="outline-destructive" className="w-full" onClick={() => dispatch({ type: 'skipClue' })}>
            {g.attempted.length ? 'Finish clue' : 'Skip clue'}
          </Button>
        </ActionBar>
      ) : (
        <ActionBar>
          {eligible.length > 0 ? (
            <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'armBuzzers', now: Date.now() })}>
              Open buzzers
            </Button>
          ) : (
            <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'skipClue' })}>
              Finish clue
            </Button>
          )}
          {g.attempted.length === 0 ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => dispatch({ type: 'closeClue' })}>
                Back to board
              </Button>
              <Button variant="outline-destructive" onClick={() => dispatch({ type: 'skipClue' })}>
                Skip clue
              </Button>
            </div>
          ) : (
            eligible.length > 0 && (
              <Button variant="outline-destructive" className="w-full" onClick={() => dispatch({ type: 'skipClue' })}>
                Finish clue
              </Button>
            )
          )}
        </ActionBar>
      )}
    </>
  );
}

/* ---------- Daily Double ---------- */

function PlayerPicker({ g, value, onChange }: { g: Game; value: string | null; onChange: (id: string) => void }) {
  const [q, setQ] = React.useState('');
  const sorted = [...g.players].sort((a, b) => Number(b.id === g.controlId) - Number(a.id === g.controlId));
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
                <span className="line-clamp-2 block font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                {p.id === g.controlId && (
                  <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] font-semibold text-gold-bright">
                    <FlagIcon className="size-3.5" aria-hidden /> Has control
                  </span>
                )}
              </span>
              <span className={cn('shrink-0 font-display text-lg', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
            </button>
          );
        })}
        {list.length === 0 && <p className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No player matches “{q}”.</p>}
      </div>
    </div>
  );
}

export function DailyDoubleView() {
  const { game: g, dispatch } = useGame();
  const clue = activeClue(g);
  const cat = activeCategory(g);
  const player = playerById(g, g.dd.playerId);
  const [pick, setPick] = React.useState<string | null>(g.dd.playerId ?? g.controlId ?? g.players[0]?.id ?? null);
  const [draft, setDraft] = React.useState('');
  const uid = React.useId();

  React.useEffect(() => {
    if (g.dd.wager !== null) setDraft(String(g.dd.wager));
  }, [g.dd.wager]);

  if (!clue || !cat) return null;

  if (g.dd.step === 'select') {
    const chosen = playerById(g, pick);
    return (
      <>
        <Body>
          <div>
            <Badge variant="dd">Daily Double</Badge>
            <h2 className="mt-2 font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">Who found it?</h2>
            <p className="mt-2 text-base leading-snug text-muted-foreground">Only that player answers, and they set the wager. The player in control is selected.</p>
          </div>
          <PlayerPicker g={g} value={pick} onChange={setPick} />
        </Body>
        <ActionBar>
          <Button size="xl" className="w-full" disabled={!chosen} onClick={() => chosen && dispatch({ type: 'ddSelect', playerId: chosen.id })}>
            Continue
          </Button>
          <Button variant="outline-destructive" className="w-full" onClick={() => dispatch({ type: 'skipClue' })}>
            Skip clue
          </Button>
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

  if (g.dd.step === 'wager') {
    return (
      <>
        <Body>
          <div>
            <Badge variant="dd">Daily Double</Badge>
            <h2 className="mt-2 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{player.name}</h2>
            <p className="mt-2 text-base leading-snug text-muted-foreground">
              Score {usd(player.score)}. Can wager up to <strong className="text-foreground">{usd(max)}</strong>. The clue stays hidden until you show it.
            </p>
          </div>
          {g.dd.wager !== null && (
            <p className="flex items-center gap-2">
              <Badge variant="ok">
                <CheckIcon aria-hidden /> Locked on their device
              </Badge>
              <span className="text-[0.9375rem] text-muted-foreground">Change it here if they say otherwise.</span>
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
        </Body>
        <ActionBar>
          <Button
            size="xl"
            className="w-full"
            disabled={invalid}
            onClick={() => {
              dispatch({ type: 'ddWager', wager: n });
              dispatch({ type: 'ddShow' });
            }}
          >
            Show clue
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => dispatch({ type: 'ddBack' })}>
              Change player
            </Button>
            <Button variant="outline-destructive" onClick={() => dispatch({ type: 'skipClue' })}>
              Skip clue
            </Button>
          </div>
        </ActionBar>
      </>
    );
  }

  return (
    <>
      <Body>
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant="dd">Daily Double</Badge>
          <span className="text-[0.9375rem] text-muted-foreground">
            {player.name} wagered {usd(g.dd.wager ?? 0)}
          </span>
        </p>
        <ClueCard category={cat.title} value={`Wager ${usd(g.dd.wager ?? 0)}`} text={clue.question} answer={clue.answer} media={clue.media} />
      </Body>
      <ActionBar note={`Correct adds ${usd(g.dd.wager ?? 0)} and keeps control with ${player.name}. Incorrect subtracts it.`}>
        <div className="grid grid-cols-2 gap-2">
          <Button size="xl" variant="destructive" onClick={() => dispatch({ type: 'judge', correct: false, now: Date.now() })}>
            Incorrect
          </Button>
          <Button size="xl" variant="correct" onClick={() => dispatch({ type: 'judge', correct: true, now: Date.now() })}>
            Correct
          </Button>
        </div>
      </ActionBar>
    </>
  );
}

/* ---------- End of a round ---------- */

export function RoundEndView({ onScores }: { onScores: () => void }) {
  const { game: g, dispatch } = useGame();
  const ranked = sortedByScore(g.players);
  const top = ranked.slice(0, 5);
  const next = g.round === 'JEOPARDY' ? 'Double Jeopardy!' : 'Final Jeopardy!';
  return (
    <>
      <Body>
        <div>
          <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">End of {roundTitle(g)}</h2>
          <p className="mt-2 text-base leading-snug text-muted-foreground">
            {g.settings.showScoresOnBoard ? 'The standings are on the TV.' : 'The TV shows a round break. Scores are hidden from the audience.'}
          </p>
        </div>
        <ol className="divide-y rounded-md border bg-studio-900" aria-label="Standings">
          {top.map((p, i) => (
            <li key={p.id} className="flex min-h-12 items-center gap-3 px-3 py-2">
              <span className="w-6 text-right font-display text-lg text-muted-foreground">{i + 1}</span>
              <span className="line-clamp-2 min-w-0 flex-1 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
              <span className={cn('font-display text-xl', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
            </li>
          ))}
        </ol>
        {ranked.length > top.length && (
          <Button variant="outline" className="w-full" onClick={onScores}>
            See all {ranked.length} scores
          </Button>
        )}
      </Body>
      <ActionBar>
        <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'continueRound' })}>
          Start {next}
        </Button>
        {cluesLeft(g) > 0 && (
          <Button variant="outline" className="w-full" onClick={() => dispatch({ type: 'backToBoard' })}>
            Back to the board
          </Button>
        )}
      </ActionBar>
    </>
  );
}

/* ---------- Final Jeopardy ---------- */

export function FinalWagersView() {
  const { game: g, dispatch } = useGame();
  const locked = g.players.filter((p) => p.wager !== undefined).length;
  const missing = g.players.length - locked;
  const list = [...g.players].sort((a, b) => Number(a.wager !== undefined) - Number(b.wager !== undefined));
  return (
    <>
      <FinalStepper step={0} />
      <Body className="space-y-4">
        <div>
          <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">Collect wagers</h2>
          <p className="mt-2 text-base leading-snug text-muted-foreground">The category is on the TV. Players enter wagers on their own devices.</p>
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
            <span>Wagers locked</span>
            <span aria-live="polite">
              {locked} of {g.players.length}
            </span>
          </div>
          <Progress value={(locked / Math.max(1, g.players.length)) * 100} aria-label={`${locked} of ${g.players.length} wagers locked`} />
        </div>
        <ul className="divide-y rounded-md border bg-studio-900">
          {list.map((p) => (
            <li key={p.id} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0">
                <span className="line-clamp-2 block font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                <span className="block text-[0.9375rem] text-muted-foreground">
                  Score {usd(p.score)}
                  {p.score <= 0 ? ' · plays for $0' : ''}
                </span>
              </span>
              {p.wager !== undefined ? (
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-display text-lg text-gold-bright">{usd(p.wager)}</span>
                  <Badge variant="ok">
                    <CheckIcon aria-hidden /> Locked
                  </Badge>
                </span>
              ) : (
                <Badge variant="wait">Waiting</Badge>
              )}
            </li>
          ))}
        </ul>
      </Body>
      <ActionBar note={missing > 0 ? `${missing} ${missing === 1 ? 'player has' : 'players have'} not locked a wager and will play for $0.` : 'Every wager is in.'}>
        <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'finalClue' })}>
          {missing > 0 ? 'Show clue anyway' : 'Show clue'}
        </Button>
      </ActionBar>
    </>
  );
}

export function FinalClueView() {
  const { game: g, dispatch } = useGame();
  const answered = g.players.filter((p) => p.finalAnswer).length;
  return (
    <>
      <FinalStepper step={1} />
      <Body>
        <ClueCard category={FINAL.category} text={FINAL.clue} answer={FINAL.answer} />
        <div>
          <div className="mb-1.5 flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
            <span>Answers in</span>
            <span aria-live="polite">
              {answered} of {g.players.length}
            </span>
          </div>
          <Progress value={(answered / Math.max(1, g.players.length)) * 100} aria-label={`${answered} of ${g.players.length} answers in`} />
        </div>
        <ul className="divide-y rounded-md border bg-studio-900" aria-label="Answer status">
          {[...g.players]
            .sort((a, b) => Number(!!a.finalAnswer) - Number(!!b.finalAnswer))
            .map((p) => (
              <li key={p.id} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
                <span className="line-clamp-2 min-w-0 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                {p.finalAnswer ? (
                  <Badge variant="ok">
                    <CheckIcon aria-hidden /> Answered
                  </Badge>
                ) : (
                  <Badge variant="wait">Writing…</Badge>
                )}
              </li>
            ))}
        </ul>
      </Body>
      <ActionBar note="Everyone sees the clue on their device. Move on when the answers are in; missing answers show as no response.">
        <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'finalReveals' })}>
          Reveal answers
        </Button>
      </ActionBar>
    </>
  );
}

function Delta({ p }: { p: Player }) {
  const w = p.wager ?? 0;
  if (w === 0) return <span className="font-display text-lg text-muted-foreground">$0</span>;
  const right = p.verdict === 'correct';
  return <span className={cn('font-display text-lg', right ? 'text-correct-bright' : 'text-incorrect-bright')}>{right ? '+' : '-'}{usd(w)}</span>;
}

export function FinalRevealView() {
  const { game: g, dispatch } = useGame();
  const order = revealOrder(g.players);
  const judged = order.filter((p) => p.judged).length;
  const active = playerById(g, g.activePlayerId);
  const upNext = order.find((p) => !p.judged && p.id !== active?.id);
  const done = judged === order.length;
  return (
    <>
      <FinalStepper step={2} />
      <Body>
        <p className="flex items-baseline justify-between font-ui text-base font-semibold uppercase tracking-[0.06em]">
          <span>Judged</span>
          <span aria-live="polite">
            {judged} of {order.length}
          </span>
        </p>
        {active && (
          <section className="rounded-md border-2 border-primary bg-studio-800 p-4" aria-label="On the TV now">
            <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">On the TV now</p>
            <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{active.name}</p>
            <p className="mt-1 text-[0.9375rem] text-muted-foreground">
              Score {usd(active.score - (active.judged ? (active.wager ?? 0) * (active.verdict === 'correct' ? 1 : -1) : 0))} · Wager {usd(active.wager ?? 0)}
            </p>
            <p className="mt-3 font-clue text-xl font-bold [overflow-wrap:anywhere]">{active.finalAnswer ?? <span className="text-muted-foreground">No response</span>}</p>
            {active.judged && (
              <p className="mt-3 flex items-center justify-between border-t pt-3">
                <Badge variant={active.verdict === 'correct' ? 'ok' : 'bad'}>{active.verdict === 'correct' ? 'Correct' : 'Incorrect'}</Badge>
                <span className="flex items-baseline gap-2">
                  <Delta p={active} />
                  <span className="font-display text-2xl text-white">{usd(active.score)}</span>
                </span>
              </p>
            )}
          </section>
        )}
        <div>
          <h3 className="mb-1.5 font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Reveal order, lowest score first</h3>
          <ul className="divide-y rounded-md border bg-studio-900">
            {order.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={p.judged || p.id === active?.id}
                  onClick={() => dispatch({ type: 'finalSelect', playerId: p.id })}
                  aria-label={`${p.name}${p.judged ? ', judged' : p.id === active?.id ? ', on the TV' : ', show on the TV'}`}
                  className={cn('flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors', !p.judged && p.id !== active?.id && 'cursor-pointer hover:bg-studio-800', p.id === active?.id && 'bg-studio-800')}
                >
                  <span className="line-clamp-2 min-w-0 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                  {p.judged ? (
                    <span className="flex shrink-0 items-center gap-2">
                      <Delta p={p} />
                      <CheckIcon className="size-5 text-ok" aria-hidden />
                    </span>
                  ) : p.id === active?.id ? (
                    <Badge>On TV</Badge>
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
      </Body>
      {active && !active.judged ? (
        <ActionBar note={`Correct adds ${usd(active.wager ?? 0)}. Incorrect subtracts it.`}>
          <div className="grid grid-cols-2 gap-2">
            <Button size="xl" variant="destructive" onClick={() => dispatch({ type: 'finalJudge', correct: false })}>
              Incorrect
            </Button>
            <Button size="xl" variant="correct" onClick={() => dispatch({ type: 'finalJudge', correct: true })}>
              Correct
            </Button>
          </div>
        </ActionBar>
      ) : done ? (
        <ActionBar note="Every answer is judged.">
          <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'endGame' })}>
            Show final scores
          </Button>
        </ActionBar>
      ) : (
        <ActionBar note="The verdict is on the TV.">
          <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'finalNext' })}>
            Reveal next{upNext ? `: ${upNext.name}` : ''}
          </Button>
        </ActionBar>
      )}
    </>
  );
}

/* ---------- Game over ---------- */

export function GameOverView() {
  const { game: g, dispatch } = useGame();
  const ranked = sortedByScore(g.players);
  const lead = ranked[0]?.score;
  const winners = ranked.filter((p) => p.score === lead);
  return (
    <>
      <FinalStepper step={4} />
      <Body>
        <section className="rounded-md border-2 border-primary bg-studio-800 p-4 text-center">
          <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">{winners.length > 1 ? `${winners.length}-way tie` : 'Winner'}</p>
          <p className="mt-1 font-display text-3xl uppercase leading-[1.05] text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{winners.map((w) => w.name).join(' & ')}</p>
          <p className="mt-1 font-display text-2xl text-white">{usd(lead ?? 0)}</p>
        </section>
        <ol className="divide-y rounded-md border bg-studio-900" aria-label="Final standings">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex min-h-12 items-center gap-3 px-3 py-2">
              <span className="w-6 text-right font-display text-lg text-muted-foreground">{i + 1}</span>
              <span className="line-clamp-2 min-w-0 flex-1 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
              <span className={cn('font-display text-xl', p.score < 0 ? 'text-incorrect-bright' : 'text-white')}>{usd(p.score)}</span>
            </li>
          ))}
        </ol>
      </Body>
      <ActionBar note="Starts a new board with the same players. Scores reset.">
        <Button size="xl" className="w-full" onClick={() => dispatch({ type: 'reset' })}>
          Start new game
        </Button>
      </ActionBar>
    </>
  );
}
