import * as React from 'react';
import { CheckIcon, FlagIcon, LockIcon, XIcon } from 'lucide-react';

import { buzzerStates, type BuzzerState } from '@/components/jeopardy/player';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { FINAL } from '@/game/data';
import { activeCategory, activeClue, ddMax, maxFinalWager, ordinal, playerById, rankOf, sortedByScore, usd, type Player } from '@/game/engine';
import { useGame } from '@/game/store';
import { useNow, useViewer } from './viewer';

function Shell({ me, children }: { me: Player; children: React.ReactNode }) {
  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-studio-900 px-4">
        <span className="min-w-0 truncate font-ui text-lg font-bold uppercase tracking-[0.06em]" title={me.name}>
          {me.name}
        </span>
        <span className={cn('shrink-0 font-display text-2xl leading-none', me.score < 0 ? 'text-incorrect-bright' : 'text-white')} aria-label={`Your score ${usd(me.score)}`}>
          {usd(me.score)}
        </span>
      </header>
      {children}
    </>
  );
}

function Centered({ children, className }: React.ComponentProps<'div'>) {
  return <div className={cn('flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto p-4', className)}>{children}</div>;
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">{children}</h2>;
}

/* ---------- Join ---------- */

function Join({ onJoin }: { onJoin: (id: string) => void }) {
  const { game: g, dispatch } = useGame();
  const [name, setName] = React.useState('');
  const uid = React.useId();
  const away = g.players.filter((p) => !p.connected);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 shrink-0 items-center border-b bg-studio-900 px-4">
        <span className="font-ui text-lg font-bold uppercase tracking-[0.06em]">Practice game</span>
      </header>
      <Centered className="justify-start pt-6">
        <Heading>Join the game</Heading>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: 'addPlayer', name });
            onJoin(`p${g.players.length + 1}`);
            setName('');
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-name`}>Your name</Label>
            <Input id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" className="h-14 text-xl" />
          </div>
          <Button size="lg" className="w-full" type="submit" disabled={!name.trim()}>
            Join
          </Button>
        </form>
        {away.length > 0 && (
          <section aria-label="Rejoin">
            <h3 className="mb-1.5 font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Dropped out? Rejoin as</h3>
            <ul className="divide-y rounded-md border bg-studio-900">
              {away.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left hover:bg-studio-800"
                    onClick={() => {
                      dispatch({ type: 'rejoin', playerId: p.id });
                      onJoin(p.id);
                    }}
                  >
                    <span className="line-clamp-2 min-w-0 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                    <span className="shrink-0 font-display text-lg text-white">{usd(p.score)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Centered>
    </div>
  );
}

/* ---------- Buzz pad ---------- */

function BuzzPad({ state, hint, onPress, icon }: { state: BuzzerState | 'out' | 'offline'; hint: string; onPress?: () => void; icon?: React.ReactNode }) {
  const known = state === 'out' ? buzzerStates.slow : state === 'offline' ? buzzerStates.waiting : buzzerStates[state];
  const label = state === 'out' ? 'Out' : state === 'offline' ? 'Offline' : known.label;
  const press = state === 'waiting' || state === 'armed';
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <div className="flex justify-center">{state === 'out' ? <Badge variant="outline">You answered</Badge> : state === 'offline' ? <Badge variant="warn">Reconnecting</Badge> : known.badge}</div>
      <button
        type="button"
        disabled={!press}
        onClick={onPress}
        aria-label={label}
        className={cn(
          'flex min-h-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-[3px] font-display text-5xl uppercase leading-none tracking-[0.02em] transition-transform enabled:cursor-pointer enabled:active:translate-y-1 disabled:cursor-default',
          known.tone,
        )}
      >
        {icon}
        {label}
      </button>
      <p className="min-h-10 text-center text-[0.9375rem] leading-snug text-muted-foreground" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}

function ClueView({ me }: { me: Player }) {
  const { game: g, dispatch } = useGame();
  const until = g.earlyBuzz[me.id] ?? 0;
  const now = useNow(until > Date.now());
  const penalty = until > now;
  const active = playerById(g, g.activePlayerId);
  const first = g.buzzes[0];
  const mine = g.buzzes.find((b) => b.playerId === me.id);
  const press = () => dispatch({ type: 'buzz', playerId: me.id, now: Date.now() });

  if (!me.connected) return <BuzzPad state="offline" hint="Your device lost its connection. Rejoin from the join screen." />;
  if (active?.id === me.id) return <BuzzPad state="winner" icon={<CheckIcon className="size-9" aria-hidden />} hint="Answer out loud. The host will judge." />;
  if (g.attempted.includes(me.id)) return <BuzzPad state="out" hint="You already answered this clue. Others can still try." />;
  if (active) {
    return (
      <BuzzPad
        state="slow"
        icon={<XIcon className="size-9" aria-hidden />}
        hint={`${active.name} buzzed first${mine && first ? `, ${mine.ms - first.ms} ms ahead of you` : ''}. You can try again if they miss.`}
      />
    );
  }
  if (penalty) return <BuzzPad state="locked" icon={<LockIcon className="size-9" aria-hidden />} hint={`You buzzed before the buzzers opened. Back in ${((until - now) / 1000).toFixed(1)} s.`} />;
  if (g.buzzersOpen) return <BuzzPad state="armed" onPress={press} hint="Buzzers are open. Tap anywhere on the pad." />;
  return <BuzzPad state="waiting" onPress={press} hint="The host is reading the clue. Pressing early locks you out for 1 second." />;
}

/* ---------- Money forms ---------- */

function WagerForm({
  title,
  detail,
  max,
  min,
  value,
  onLock,
  locked,
}: {
  title: string;
  detail: React.ReactNode;
  max: number;
  min: number;
  value?: number;
  onLock: (n: number) => void;
  locked?: boolean;
}) {
  const [draft, setDraft] = React.useState(value !== undefined ? String(value) : '');
  const uid = React.useId();
  const n = Number(draft);
  const bad = draft === '' || !Number.isFinite(n) || n < min || n > max;
  const msg = draft === '' ? undefined : n > max ? `The most you can wager is ${usd(max)}.` : n < min ? `The minimum wager is ${usd(min)}.` : undefined;
  return (
    <form
      className="flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!bad) onLock(n);
      }}
    >
      <div>
        <Heading>{title}</Heading>
        <p className="mt-2 text-base leading-snug text-muted-foreground">{detail}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-wager`}>Your wager (up to {usd(max)})</Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xl text-muted-foreground" aria-hidden>
            $
          </span>
          <Input id={`${uid}-wager`} inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))} aria-invalid={!!msg} aria-describedby={`${uid}-msg`} className="h-14 pl-8 text-right font-display text-2xl" />
        </div>
        <p id={`${uid}-msg`} className={cn('min-h-5 text-[0.9375rem]', msg ? 'text-bad' : 'text-muted-foreground')}>
          {msg ?? (locked ? 'Locked in. You can change it until the host moves on.' : '')}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" onClick={() => setDraft(String(min))}>
          Min
        </Button>
        <Button type="button" variant="outline" onClick={() => setDraft(String(Math.max(min, Math.floor(max / 2 / 5) * 5)))}>
          Half
        </Button>
        <Button type="button" variant="outline" onClick={() => setDraft(String(max))}>
          All in
        </Button>
      </div>
      <Button size="lg" type="submit" disabled={bad}>
        {locked ? 'Update wager' : 'Lock wager'}
      </Button>
    </form>
  );
}

function DailyDoubleView({ me }: { me: Player }) {
  const { game: g, dispatch } = useGame();
  const who = playerById(g, g.dd.playerId);
  const clue = activeClue(g);
  const cat = activeCategory(g);
  if (who?.id !== me.id) {
    return (
      <Centered>
        <Badge variant="dd" className="self-start">
          Daily Double
        </Badge>
        <Heading>{who ? `${who.name} found it` : 'Daily Double'}</Heading>
        <p className="text-base leading-snug text-muted-foreground">{g.dd.step === 'clue' ? 'Listen to the clue. Only they answer.' : 'They are choosing a wager. You sit this one out.'}</p>
      </Centered>
    );
  }
  if (g.dd.step === 'select') {
    return (
      <Centered>
        <Badge variant="dd" className="self-start">
          Daily Double
        </Badge>
        <Heading>You found it</Heading>
        <p className="text-base leading-snug text-muted-foreground">The host is confirming who found the Daily Double.</p>
      </Centered>
    );
  }
  if (g.dd.step === 'wager') {
    return (
      <WagerForm
        key={g.dd.wager ?? 'new'}
        title="Daily Double wager"
        detail={cat ? `Category: ${cat.title}` : ''}
        min={5}
        max={ddMax(g, me)}
        value={g.dd.wager ?? undefined}
        locked={g.dd.wager !== null}
        onLock={(n) => dispatch({ type: 'ddWager', wager: n })}
      />
    );
  }
  return (
    <Centered>
      <Badge variant="dd" className="self-start">
        Daily Double · {usd(g.dd.wager ?? 0)}
      </Badge>
      <Heading>You are answering</Heading>
      <p className="font-clue text-lg font-bold uppercase leading-snug [overflow-wrap:anywhere]">{clue?.question}</p>
      <p className="text-base text-muted-foreground">Answer out loud. The host will judge.</p>
    </Centered>
  );
}

function FinalView({ me }: { me: Player }) {
  const { game: g, dispatch } = useGame();
  const [answer, setAnswer] = React.useState(me.finalAnswer ?? '');
  const uid = React.useId();
  const max = maxFinalWager(me);

  if (g.final.step === 'wagers') {
    if (max <= 0) {
      return (
        <Centered>
          <Heading>Final Jeopardy</Heading>
          <p className="text-base leading-snug text-muted-foreground">Category: {FINAL.category}</p>
          <p className="rounded-md border bg-studio-900 p-3 text-base leading-snug">With {usd(me.score)} you play for $0. Nothing to enter.</p>
        </Centered>
      );
    }
    return (
      <WagerForm
        key={me.wager ?? 'new'}
        title="Final wager"
        detail={`Category: ${FINAL.category}`}
        min={0}
        max={max}
        value={me.wager}
        locked={me.wager !== undefined}
        onLock={(n) => dispatch({ type: 'finalWager', playerId: me.id, wager: n })}
      />
    );
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
      onSubmit={(e) => {
        e.preventDefault();
        dispatch({ type: 'finalAnswer', playerId: me.id, answer });
      }}
    >
      <div>
        <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">{FINAL.category}</p>
        <p className="mt-2 font-clue text-xl font-bold uppercase leading-snug [overflow-wrap:anywhere]">{FINAL.clue}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-answer`}>Your response</Label>
        <Textarea id={`${uid}-answer`} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Who is…" className="min-h-24 text-lg" />
        <p className="min-h-5 text-[0.9375rem] text-muted-foreground">{me.finalAnswer ? 'Locked in. You can change it until the host reveals answers.' : `Wager ${usd(me.wager ?? 0)}.`}</p>
      </div>
      <Button size="lg" type="submit" disabled={!answer.trim()} className="mt-auto">
        {me.finalAnswer ? 'Update answer' : 'Lock answer'}
      </Button>
    </form>
  );
}

function RevealView({ me }: { me: Player }) {
  const { game: g } = useGame();
  const on = g.activePlayerId === me.id;
  return (
    <Centered>
      <Heading>{me.judged ? (me.verdict === 'correct' ? 'Correct' : 'Incorrect') : on ? 'You are on the TV' : 'Reveals in progress'}</Heading>
      {me.judged ? (
        <p className="text-base leading-snug">
          Wager {usd(me.wager ?? 0)}. Your total is <strong className="font-display text-xl text-white">{usd(me.score)}</strong>.
        </p>
      ) : (
        <p className="text-base leading-snug text-muted-foreground">The host judges players from the lowest score up. Yours comes up soon.</p>
      )}
      <dl className="rounded-md border bg-studio-900 p-3 text-base">
        <dt className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">Your response</dt>
        <dd className="mt-0.5 font-clue font-bold [overflow-wrap:anywhere]">{me.finalAnswer ?? 'No response'}</dd>
      </dl>
    </Centered>
  );
}

function OverView({ me }: { me: Player }) {
  const { game: g } = useGame();
  const ranked = sortedByScore(g.players);
  const rank = rankOf(g.players, me.id);
  const shown = ranked.slice(0, 5);
  const you = shown.some((p) => p.id === me.id) ? null : me;
  return (
    <Centered>
      <Heading>{rank === 1 ? 'You won' : `You finished ${ordinal(rank)}`}</Heading>
      <p className="text-base text-muted-foreground">
        {usd(me.score)} · {ordinal(rank)} of {g.players.length}
      </p>
      <ol className="divide-y rounded-md border bg-studio-900" aria-label="Top scores">
        {shown.map((p, i) => (
          <li key={p.id} className={cn('flex min-h-11 items-center gap-3 px-3 py-1.5', p.id === me.id && 'bg-studio-800 shadow-[inset_0_0_0_2px_var(--color-gold-bright)]')}>
            <span className="w-6 text-right font-display text-lg text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-ui text-base font-bold uppercase tracking-[0.04em]">{p.name}</span>
            <span className="font-display text-lg">{usd(p.score)}</span>
          </li>
        ))}
        {you && (
          <li className="flex min-h-11 items-center gap-3 bg-studio-800 px-3 py-1.5 shadow-[inset_0_0_0_2px_var(--color-gold-bright)]">
            <span className="w-6 text-right font-display text-lg text-muted-foreground">{rank}</span>
            <span className="min-w-0 flex-1 truncate font-ui text-base font-bold uppercase tracking-[0.04em]">{you.name}</span>
            <span className="font-display text-lg">{usd(you.score)}</span>
          </li>
        )}
      </ol>
    </Centered>
  );
}

/**
 * The player's phone. `viewerId` pins who it is (used by guide frames); without it the window uses its saved player,
 * and shows the join screen when there is none.
 */
export function PlayerApp({ viewerId, className }: { viewerId?: string | null; className?: string }) {
  const { game: g } = useGame();
  const [stored, setStored] = useViewer();
  const id = viewerId !== undefined ? viewerId : stored;
  const me = playerById(g, id);

  if (!me) {
    return (
      <div className={cn('h-full min-h-0 bg-background text-foreground', className)}>
        <Join onJoin={setStored} />
      </div>
    );
  }

  const control = g.controlId === me.id && g.settings.showControl;
  let view: React.ReactNode;
  switch (g.phase) {
    case 'BOARD':
      view = (
        <Centered>
          <Heading>{control ? 'You pick next' : 'Waiting for a clue'}</Heading>
          <p className="text-base leading-snug text-muted-foreground">{control ? 'Tell the host which clue you want.' : 'The host will pick the next clue from the board.'}</p>
          {g.notice && (
            <p role="status" className="rounded-md border bg-studio-900 px-3 py-2 text-[0.9375rem] leading-snug">
              {g.notice}
            </p>
          )}
          {control && (
            <Badge className="self-start">
              <FlagIcon aria-hidden /> In control
            </Badge>
          )}
        </Centered>
      );
      break;
    case 'CLUE':
      view = <ClueView me={me} />;
      break;
    case 'DAILY_DOUBLE':
      view = <DailyDoubleView me={me} />;
      break;
    case 'ROUND_END':
      view = (
        <Centered>
          <Heading>Round over</Heading>
          <p className="text-base leading-snug text-muted-foreground">
            You are {ordinal(rankOf(g.players, me.id))} of {g.players.length}. The host will start the next round.
          </p>
        </Centered>
      );
      break;
    case 'FINAL_JEOPARDY':
      view = <FinalView key={g.final.step} me={me} />;
      break;
    case 'FINAL_REVEAL':
      view = <RevealView me={me} />;
      break;
    case 'GAME_OVER':
      view = <OverView me={me} />;
      break;
  }

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-background text-foreground', className)}>
      <Shell me={me}>{view}</Shell>
    </div>
  );
}
