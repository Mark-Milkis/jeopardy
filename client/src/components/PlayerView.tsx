import React, { useEffect, useRef, useState } from 'react';
import { CheckIcon, FlagIcon, RefreshCwIcon, SearchIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useNow } from '@/hooks/useMedia';
import { useGame } from '../services/gameService';
import { BuzzerStatus, GamePhase } from '../types';
import type { Player } from '../types';
import { BuzzPad } from './jeopardy/buzzer';
import { BoostMark, PhoneBoosts, ResponseHint } from './jeopardy/boosts';
import { Centered, Heading } from './jeopardy/phone';
import { PhoneStage } from './PhoneGame';
import type { PhoneBuzzer } from './PhoneGame';
import { ddMax, ddStep, finalClue, findActive, hasAnswer, hasWager, isTied, maxFinalWager, ordinal, playerById, rankOf, sortedByScore, usd } from '../utils/game';

const NAME_MAX = 40;

function Banner({ tone, children }: { tone: 'ok' | 'bad'; children: React.ReactNode }) {
  return (
    <p role="status" className={cn('shrink-0 px-4 py-2 text-center font-ui text-base font-bold uppercase tracking-[0.06em] text-white', tone === 'ok' ? 'bg-correct' : 'bg-incorrect')}>
      {children}
    </p>
  );
}

/** A refusal from the server (name taken, wager out of range), shown inline until dismissed. */
function NoticeLine({ children, onDismiss }: { children: React.ReactNode; onDismiss: () => void }) {
  return (
    <p role="alert" className="flex items-start justify-between gap-3 rounded-md border border-bad/60 bg-incorrect/20 px-3 py-2 text-[0.9375rem] leading-snug">
      <span className="min-w-0">{children}</span>
      <button type="button" onClick={onDismiss} className="shrink-0 cursor-pointer font-ui text-base font-bold uppercase tracking-[0.06em] underline underline-offset-4">
        Dismiss
      </button>
    </p>
  );
}

/* ---------- Money forms ---------- */

function WagerForm({
  title,
  badge,
  detail,
  max,
  min,
  value,
  onLock,
  locked,
  lockedHint = 'Locked in. You can change it until the host moves on.',
}: {
  title: string;
  badge?: React.ReactNode;
  detail: React.ReactNode;
  max: number;
  min: number;
  value?: number;
  onLock: (n: number) => void;
  locked?: boolean;
  lockedHint?: string;
}) {
  const [draft, setDraft] = useState(value !== undefined && value !== null ? String(value) : max === 0 ? '0' : '');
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
        {badge}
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
          {msg ?? (locked ? lockedHint : '')}
        </p>
      </div>
      {max > min && (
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
      )}
      <Button size="lg" type="submit" disabled={bad}>
        {locked ? 'Update wager' : 'Lock wager'}
      </Button>
    </form>
  );
}

/* ---------- Final Jeopardy ---------- */

function FinalView({ me }: { me: Player }) {
  const { gameState: g, submitWager, submitFinalAnswer } = useGame();
  const fj = finalClue(g);
  const [draft, setDraft] = useState<string>();
  const answer = draft ?? me.finalAnswer ?? '';
  const uid = React.useId();
  const max = maxFinalWager(me);
  const category = fj?.category.title ?? 'Final Jeopardy';

  if (g.phase === GamePhase.BOARD) {
    return (
      <WagerForm
        key={me.wager ?? 'new'}
        title="Final wager"
        detail={
          max === 0 ? (
            <>
              Category: {category}. With {usd(me.score)} you can wager $0.
            </>
          ) : (
            `Category: ${category}`
          )
        }
        min={0}
        max={max}
        value={me.wager ?? undefined}
        locked={hasWager(me)}
        onLock={(n) => submitWager(me.id, n)}
      />
    );
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
      onSubmit={(e) => {
        e.preventDefault();
        submitFinalAnswer(me.id, answer);
      }}
    >
      <div>
        <p className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">{category}</p>
        {fj && <p className="mt-2 font-clue text-xl font-bold uppercase leading-snug [overflow-wrap:anywhere]">{fj.clue.question ?? ''}</p>}
        <ResponseHint text={g.responseHint} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-answer`}>Your response</Label>
        <Textarea id={`${uid}-answer`} value={answer} onChange={(e) => setDraft(e.target.value)} placeholder="Who is…" className="min-h-24 text-lg" />
        <p className="min-h-5 text-[0.9375rem] text-muted-foreground">{hasAnswer(me) ? 'Locked in. You can change it until the host reveals answers.' : `Wager ${usd(me.wager ?? 0)}.`}</p>
      </div>
      <Button size="lg" type="submit" disabled={!answer.trim()} className="mt-auto">
        {hasAnswer(me) ? 'Update answer' : 'Lock answer'}
      </Button>
    </form>
  );
}

function RevealView({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const on = g.activePlayerId === me.id;
  const judged = !!me.isFinalAnswerJudged;
  return (
    <Centered>
      <Heading>{judged ? (me.finalAnswerCorrect ? 'Correct' : 'Incorrect') : on ? 'You are on the TV' : 'Look at the board'}</Heading>
      {judged ? (
        <p className="text-base leading-snug">
          Wager {usd(me.wager ?? 0)}. Your total is <strong className="font-display text-xl text-white">{usd(me.score)}</strong>.
        </p>
      ) : (
        <p className="text-base leading-snug text-muted-foreground">The host reveals players from the lowest score up. Yours comes up soon.</p>
      )}
      <dl className="rounded-md border bg-studio-900 p-3 text-base">
        <dt className="font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">Your response</dt>
        <dd className="mt-0.5 font-clue font-bold [overflow-wrap:anywhere]">{me.finalAnswer?.trim() ? me.finalAnswer : 'No response'}</dd>
      </dl>
    </Centered>
  );
}

function OverView({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const ranked = sortedByScore(g.players);
  const rank = rankOf(g.players, me.id);
  const tied = isTied(g.players, me.id);
  const shown = ranked.slice(0, 5);
  const you = shown.some((p) => p.id === me.id) ? null : me;
  return (
    <Centered>
      <Heading>{rank === 1 && !tied ? 'You won' : rank === 1 ? 'You tied for the win' : `You ${tied ? 'tied for' : 'finished'} ${ordinal(rank)}`}</Heading>
      <p className="text-base text-muted-foreground">
        {usd(me.score)} · {ordinal(rank)} of {g.players.length}
      </p>
      <ol className="divide-y rounded-md border bg-studio-900" aria-label="Top scores">
        {shown.map((p) => (
          <li key={p.id} className={cn('flex min-h-11 items-center gap-3 px-3 py-1.5', p.id === me.id && 'bg-studio-800 shadow-[inset_0_0_0_2px_var(--color-gold-bright)]')}>
            <span className="w-6 text-right font-display text-lg text-muted-foreground">{rankOf(g.players, p.id)}</span>
            <span className="min-w-0 flex-1 truncate font-ui text-base font-bold uppercase tracking-[0.04em]">{p.boosts && <BoostMark />} {p.name}</span>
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

/* ---------- Daily Double ---------- */

function DailyDoubleView({ me }: { me: Player }) {
  const { gameState: g, submitDailyDoubleWager } = useGame();
  const who = playerById(g, g.dailyDoublePlayerId);
  const found = findActive(g);
  const wagered = g.dailyDoubleWager !== null && g.dailyDoubleWager !== undefined;
  if (who?.id !== me.id) {
    return (
      <Centered>
        <Badge variant="dd" className="self-start">
          Daily Double
        </Badge>
        <Heading>{who ? `${who.name} found it` : 'Daily Double'}</Heading>
        <p className="text-base leading-snug text-muted-foreground">{who ? (wagered ? 'Listen to the clue. Only they answer.' : 'They are choosing a wager. You sit this one out.') : 'The host is choosing who found it.'}</p>
      </Centered>
    );
  }
  if (!wagered) {
    const sent = g.dailyDoubleSubmittedWager ?? null;
    const max = ddMax(g, me);
    return (
      <WagerForm
        key={sent ?? 'new'}
        badge={
          <Badge variant="dd" className="mb-2">
            Daily Double
          </Badge>
        }
        title="You found it"
        detail={`Score ${usd(me.score)}. Wager $5 to ${usd(max)}. The host shows the clue once your wager is locked.`}
        min={5}
        max={max}
        value={sent ?? undefined}
        locked={sent !== null}
        lockedHint="Locked in. You can change it until the host shows the clue."
        onLock={(n) => submitDailyDoubleWager(me.id, n)}
      />
    );
  }
  return (
    <Centered>
      <Badge variant="dd" className="self-start">
        Daily Double · {usd(g.dailyDoubleWager ?? 0)}
      </Badge>
      <Heading>You are answering</Heading>
      <p className="font-clue text-lg font-bold uppercase leading-snug [overflow-wrap:anywhere]">{found?.clue.question ?? ''}</p>
      <ResponseHint text={g.responseHint} />
      <p className="text-base text-muted-foreground">Answer out loud. The host will judge.</p>
    </Centered>
  );
}

/* ---------- The phone ---------- */

const PlayerView: React.FC = () => {
  const { gameState: g, joinGame, rejoinAs, buzz, currentPlayerId, isConnected, notice, dismissNotice, serverNow } = useGame();
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [showReconnected, setShowReconnected] = useState(false);
  const [root, setRoot] = useState<HTMLDivElement | null>(null); // Sheets open inside the phone, not over the page

  // Optimistic buzzer state, set on tap and cleared when the server answers
  const [isPendingBuzz, setIsPendingBuzz] = useState(false);
  const pendingBuzzTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = currentPlayerId ? g.players.find((p) => p.id === currentPlayerId) : undefined;
  const lockedUntil = player?.lockedOutUntil ?? 0;
  const remaining = lockedUntil - serverNow();
  const isLockedOut = remaining > 0 && player?.buzzerStatus === BuzzerStatus.LOCKED;
  useNow(isLockedOut, 50);
  const uid = React.useId();

  const disconnected = useRef(false);
  useEffect(() => {
    if (!isConnected && currentPlayerId) disconnected.current = true;
    if (isConnected && disconnected.current) {
      disconnected.current = false;
      setShowReconnected(true);
      const timer = setTimeout(() => setShowReconnected(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isConnected, currentPlayerId]);

  // Clear the optimistic state and buzz the phone when the server confirms the outcome
  useEffect(() => {
    const curr = player?.buzzerStatus;
    if (curr !== BuzzerStatus.ARMED) {
      if (pendingBuzzTimeoutRef.current) {
        clearTimeout(pendingBuzzTimeoutRef.current);
        pendingBuzzTimeoutRef.current = null;
      }
      setIsPendingBuzz(false);
    }
    if (!player || typeof navigator === 'undefined' || !navigator.vibrate) return;
    if (curr === BuzzerStatus.WINNER) navigator.vibrate([100, 50, 100]);
    else if (curr === BuzzerStatus.LOSER) navigator.vibrate(200);
    else if (curr === BuzzerStatus.ARMED) navigator.vibrate(50);
  }, [player?.buzzerStatus, lockedUntil]);

  useEffect(() => {
    return () => {
      if (pendingBuzzTimeoutRef.current) clearTimeout(pendingBuzzTimeoutRef.current);
    };
  }, []);

  const handleBuzz = () => {
    if (!player || isPendingBuzz) return;
    buzz(player.id);
    setIsPendingBuzz(true);
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(50);
    // Safety valve: clear the pending state if the server never answers (e.g. a dropped connection)
    pendingBuzzTimeoutRef.current = setTimeout(() => setIsPendingBuzz(false), 2000);
  };

  /* --- Join --- */
  if (!currentPlayerId) {
    const away = g.players.filter((p) => p.isConnected === false);
    const online = g.players.length - away.length;
    const list = away.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    return (
      <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-studio-900 px-4">
          <span className="font-ui text-lg font-bold uppercase tracking-[0.06em]">Game {g.gameId}</span>
          <span className={cn('flex items-center gap-1.5 text-[0.8125rem]', isConnected ? 'text-ok' : 'text-warn')} role="status">
            <span className={cn('size-2.5 rounded-full', isConnected ? 'bg-ok' : 'bg-warn')} aria-hidden />
            {isConnected ? 'Connected' : 'Connecting to the server'}
          </span>
        </header>
        <Centered className="mx-auto w-full max-w-md justify-start pt-6">
          <Heading>{g.locked ? 'Game locked' : 'Join the game'}</Heading>
          <p className="-mt-2 text-base text-muted-foreground">
            {online} {online === 1 ? 'player' : 'players'} in the game
          </p>
          {notice && <NoticeLine onDismiss={dismissNotice}>{notice}</NoticeLine>}
          {g.locked ? <p role="status">The host has paused new players. You can join here when the host unlocks the game.</p> : <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) joinGame(name.trim());
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-name`}>Your name</Label>
              <Input id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="off" className="h-14 text-xl" />
            </div>
            <Button size="lg" className="w-full" type="submit" disabled={!isConnected || !name.trim()}>
              Join game
            </Button>
          </form>}
          {!g.locked && away.length > 0 && (
            <section aria-label="Rejoin an existing player">
              <h3 className="mb-1.5 font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">Dropped out? Rejoin as</h3>
              {away.length > 6 && (
                <div className="relative mb-2">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find your name" aria-label="Find your name" className="pl-10" />
                </div>
              )}
              <ul className="max-h-72 divide-y overflow-y-auto rounded-md border bg-studio-900">
                {list.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={!isConnected}
                      className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left hover:bg-studio-800 disabled:cursor-default disabled:opacity-60"
                      onClick={() => rejoinAs(p.id)}
                    >
                      <span className="line-clamp-2 min-w-0 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{p.name}</span>
                      <span className="shrink-0 font-display text-lg text-white">{usd(p.score)}</span>
                    </button>
                  </li>
                ))}
                {list.length === 0 && <li className="px-3 py-4 text-[0.9375rem] text-muted-foreground">No name matches “{q}”.</li>}
              </ul>
            </section>
          )}
        </Centered>
      </div>
    );
  }

  /* --- Waiting for the server to find this player --- */
  if (!player) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <Heading>Connecting</Heading>
        <p className="max-w-xs text-base leading-snug text-muted-foreground">Looking for your seat in the game. If this takes more than a few seconds, refresh to join again.</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          <RefreshCwIcon /> Refresh
        </Button>
      </div>
    );
  }

  const control = g.controlPlayerId === player.id && g.showControl !== false;
  const rank = rankOf(g.players, player.id);
  const missed = (g.missedPlayerIds ?? []).includes(player.id);
  const answering = playerById(g, g.activePlayerId);
  const penaltyMs = player.boosts?.shortLockout ? Math.min(500, g.earlyBuzzPenaltyDuration) : g.earlyBuzzPenaltyDuration;
  const penaltySeconds = Math.round(penaltyMs / 100) / 10;
  const isFinalRound = g.round === 'FINAL_JEOPARDY';
  const phones = !!g.phonesOnly;
  const wagering = g.phase === GamePhase.DAILY_DOUBLE && g.dailyDoublePlayerId === player.id && ddStep(g) === 'wager';

  // One description of the buzzer: the full-screen pad in a TV room, the small one under the clue in a phones-only room
  const penalty = `${penaltySeconds} ${penaltySeconds === 1 ? 'second' : 'seconds'}`;
  const backIn = (remaining / 1000).toFixed(1);
  const othersLeft = g.players.some((p) => !(g.missedPlayerIds ?? []).includes(p.id));
  let buzzer: PhoneBuzzer;
  if (!isConnected) {
    buzzer = { state: 'offline', hint: 'Your device lost its connection. It will rejoin on its own.', short: 'Reconnecting…' };
  } else if (player.buzzerStatus === BuzzerStatus.WINNER) {
    buzzer = { state: 'winner', hint: 'Answer out loud. The host will judge.', short: 'Answer out loud.' };
  } else if (missed) {
    // One attempt per clue: out until the host moves to the next clue, whatever the buzzers do
    buzzer = {
      state: 'out',
      hint: othersLeft ? 'You already answered this clue. Others can still try.' : 'Everyone has tried this clue. The host will read the response.',
      short: 'You answered this clue.',
    };
  } else if (isLockedOut) {
    buzzer = { state: 'locked', hint: `You buzzed before the buzzers opened. Back in ${backIn} s.`, short: `Back in ${backIn} s.` };
  } else if (isPendingBuzz) {
    buzzer = { state: 'sent', hint: 'Waiting for the server to confirm.', short: 'Checking…' };
  } else if (player.buzzerStatus === BuzzerStatus.LOSER) {
    const lead = answering?.boosts?.headStartMs;
    buzzer = { state: 'slow', hint: `${answering?.name ?? 'Someone'} buzzed first${lead ? ` (${lead / 1000} s head start)` : ''}. You can try again if they miss.`, short: 'You can try again if they miss.' };
  } else if (player.buzzerStatus === BuzzerStatus.ARMED) {
    buzzer = { state: 'armed', onPress: handleBuzz, hint: 'Buzzers are open. Tap anywhere on the pad.', short: 'Tap to buzz in.' };
  } else if (player.buzzerStatus === BuzzerStatus.LOCKED) {
    const early = penaltyMs ? `Pressing early locks you out for ${penalty}.` : 'Wait for your pad to turn green.';
    const leader = g.buzzersOpen && g.players.find(p => p.isConnected && p.buzzerStatus === BuzzerStatus.ARMED && p.boosts?.headStartMs);
    const waitingFor = leader ? `${leader.name} has a head start.` : g.buzzersOpen ? 'Your buzzer opens shortly.' : undefined;
    buzzer = { state: 'waiting', onPress: handleBuzz, waitingFor, hint: `${waitingFor ?? 'The host is reading the clue.'} ${early}`, short: early };
  } else {
    buzzer = { state: 'waiting', hint: 'Waiting for the host.', short: 'Waiting for the host.' };
  }

  let view: React.ReactNode;
  if (g.phase === GamePhase.GAME_OVER) {
    view = <OverView me={player} />;
  } else if (isFinalRound && (g.phase === GamePhase.BOARD || g.phase === GamePhase.CLUE)) {
    view = <FinalView key={g.phase} me={player} />;
  } else if (phones && !wagering) {
    view = <PhoneStage me={player} buzzer={buzzer} container={root} />;
  } else if (isFinalRound && g.phase === GamePhase.FINAL_REVEAL) {
    view = <RevealView me={player} />;
  } else if (g.phase === GamePhase.DAILY_DOUBLE) {
    view = <DailyDoubleView me={player} />;
  } else if (g.phase === GamePhase.ROUND_END) {
    view = (
      <Centered>
        <Heading>Round over</Heading>
        <p className="text-base leading-snug text-muted-foreground">The host will start the next round. Look at the board.</p>
      </Centered>
    );
  } else if (g.phase === GamePhase.BOARD || !g.activeClueId) {
    view = (
      <Centered>
        <Heading>{!g.categories.length ? `You’re in game ${g.gameId}` : control ? 'You pick next' : 'Waiting for a clue'}</Heading>
        <p className="text-base leading-snug text-muted-foreground">{!g.categories.length ? 'Waiting for the host to start the game.' : control ? 'Tell the host which clue you want.' : 'The host will pick the next clue from the board.'}</p>
        {control && (
          <Badge className="self-start">
            <FlagIcon aria-hidden /> In control
          </Badge>
        )}
      </Centered>
    );
  } else {
    view = <><ResponseHint text={g.responseHint} /><BuzzPad state={buzzer.state} hint={buzzer.hint} onPress={buzzer.onPress} /></>;
  }

  return (
    <div ref={setRoot} className={cn('relative flex h-full min-h-0 flex-col bg-background text-foreground', phones && '[container:phone/size] mx-auto w-full max-w-[42rem] phone-screen-landscape:max-w-[60rem]')}>
      {!isConnected && <Banner tone="bad">Connection lost. Reconnecting…</Banner>}
      {isConnected && showReconnected && <Banner tone="ok">Reconnected. Welcome back, {player.name}</Banner>}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-studio-900 px-4 phone-landscape:h-12">
        <div className="min-w-0">
          <h1 className="truncate font-ui text-lg font-bold uppercase leading-none tracking-[0.06em]" title={player.name}>
            {player.name}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[0.8125rem] leading-none text-muted-foreground">
            {control && <FlagIcon className="size-3.5 text-gold-bright" aria-label="In control" />}
            Rank {rank} of {g.players.length}
          </p>
        </div>
        <PhoneBoosts me={player} players={g.players} container={root} />
        <span className={cn('shrink-0 font-display text-2xl leading-none', player.score < 0 ? 'text-incorrect-bright' : 'text-white')} aria-label={`Your score ${usd(player.score)}`}>
          {usd(player.score)}
        </span>
      </header>
      {notice && (
        <div className="shrink-0 px-4 pt-3">
          <NoticeLine onDismiss={dismissNotice}>{notice}</NoticeLine>
        </div>
      )}
      {view}
    </div>
  );
};

export default PlayerView;
