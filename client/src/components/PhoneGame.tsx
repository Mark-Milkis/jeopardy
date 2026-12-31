import * as React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useGame } from '../services/gameService';
import { GamePhase } from '../types';
import type { Player } from '../types';
import { BuzzPad } from './jeopardy/buzzer';
import { BoostMark, ResponseHint } from './jeopardy/boosts';
import type { BuzzerState } from './jeopardy/buzzer';
import { Sheet } from './jeopardy/sheet';
import { AnsweringBar, Centered, DailyDoubleCard, FinalRevealCard, Heading, PadNote, PhoneBoard, PhoneClueCard, PickBar, RankedList, RevealCard, StandingsStrip, StatusBar } from './jeopardy/phone';
import { ddStep, finalClue, findActive, ordinal, playerById, rankOf, roundName, usd } from '../utils/game';

/** What this player's buzzer shows and does. PlayerView works it out once; the room's layout decides how big to draw it. */
export type PhoneBuzzer = { state: BuzzerState; hint: string; short: string; waitingFor?: string; onPress?: () => void };

/**
 * What a phone shows in a phones-only room: the board, the clue with a small buzzer, the correct response, the Daily
 * Double, the round break and the Final reveal. Joining, wagers, Final answers and the final scores stay with PlayerView.
 */
export function PhoneStage({ me, buzzer, container }: { me: Player; buzzer: PhoneBuzzer; container: HTMLElement | null }) {
  const { gameState: g } = useGame();
  if (g.phase === GamePhase.ROUND_END) return <RoundBreak me={me} />;
  if (g.round === 'FINAL_JEOPARDY' && g.phase === GamePhase.FINAL_REVEAL) return <FinalReveal me={me} />;
  if (g.phase === GamePhase.DAILY_DOUBLE) return <DailyDouble me={me} />;
  if (g.phase === GamePhase.CLUE && findActive(g)) return <ClueStage me={me} buzzer={buzzer} />;
  if (!g.categories.length) return <Lobby me={me} />;
  return <PickStage me={me} container={container} />;
}

function Lobby({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const online = g.players.filter((p) => p.isConnected !== false);
  return (
    <Centered>
      <Heading>You’re in game {g.gameId}</Heading>
      <p className="text-base leading-snug text-muted-foreground">Waiting for the host to start the game. The board appears here, on your phone.</p>
      <section aria-label="Players in the game" aria-live="polite" className="space-y-2">
        <h3 className="font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200">
          {online.length} {online.length === 1 ? 'player' : 'players'} connected
        </h3>
        <ul className="flex flex-wrap gap-2">
          {online.map((p) => (
            <li key={p.id} className={cn('max-w-full rounded-full border px-3 py-1 font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]', p.id === me.id && 'border-gold-bright text-gold-bright')}>
              {p.boosts && <BoostMark />} {p.name}
            </li>
          ))}
        </ul>
      </section>
    </Centered>
  );
}

/* ---------- Picking a clue ---------- */

function PickStage({ me, container }: { me: Player; container: HTMLElement | null }) {
  const { gameState: g, pickClue } = useGame();
  const [named, setNamed] = React.useState<string | null>(null);
  const [nameOpen, setNameOpen] = React.useState(false);
  const [everyone, setEveryone] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [hidden, setHidden] = React.useState<string | null>(null);

  const showScores = !!g.showScoresOnBoard;
  const known = g.showControl !== false || !!g.playerPicks;
  const controller = known ? playerById(g, g.controlPlayerId) : null;
  const mine = controller?.id === me.id;
  const myTurn = !!g.playerPicks && mine;
  const picking = myTurn && !sent;

  React.useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(() => setSent(false), 1500);
    return () => window.clearTimeout(timer);
  }, [sent]);
  React.useEffect(() => {
    if (myTurn && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(80);
  }, [myTurn]);

  const reveal = g.lastReveal && g.lastReveal.clueId !== hidden ? g.lastReveal : null;
  const found = reveal ? g.categories.flatMap((c) => c.clues.map((clue) => ({ category: c, clue }))).find((x) => x.clue.id === reveal.clueId) : undefined;
  const who = reveal ? playerById(g, reveal.playerId) : undefined;
  const you = who?.id === me.id;
  const standings = (flat?: boolean) =>
    showScores ? <StandingsStrip players={g.players} meId={me.id} onAll={() => setEveryone(true)} flat={flat} className={flat ? undefined : 'phone-landscape:col-start-1 phone-landscape:row-start-2'} /> : null;

  const title = controller ? (mine ? 'Your pick' : `${controller.name}’s pick`) : 'Host picks';
  const hint = mine
    ? g.playerPicks
      ? 'Tap a clue on the board.'
      : 'Tell the host which clue.'
    : controller
      ? g.playerPicks
        ? 'They tap a clue on their phone.'
        : 'The host opens their clue.'
      : 'The host opens the next clue.';
  const category = g.categories.find((c) => c.id === named);

  return (
    <>
      {reveal ? (
        <RevealCard
          category={found?.category.title ?? ''}
          label={reveal.dailyDouble ? `Daily Double · ${usd(reveal.amount)}` : found ? usd(found.clue.value) : ''}
          answer={reveal.answer}
          tone={!who ? 'quiet' : reveal.correct ? 'ok' : 'bad'}
          headline={!who ? 'Nobody got it' : `${you ? 'You' : who.name} ${reveal.correct ? 'got it' : 'missed'}`}
          amount={who ? `${reveal.correct ? '+' : '-'}${usd(reveal.amount)}` : undefined}
        >
          {picking && (
            <div className="shrink-0 bg-background p-3">
              <Button size="lg" className="w-full" onClick={() => setHidden(reveal.clueId)}>
                Show board
              </Button>
            </div>
          )}
          {standings(true)}
        </RevealCard>
      ) : (
        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)_auto] bg-board-screen phone-landscape:grid-cols-[minmax(10rem,30cqw)_minmax(0,1fr)] phone-landscape:grid-rows-[auto_minmax(0,1fr)]">
          <PickBar title={title} hint={hint} mine={mine} className={cn('phone-landscape:col-start-1 phone-landscape:row-start-1', !showScores && 'phone-landscape:row-span-2')} />
          <PhoneBoard
            categories={g.categories}
            picking={picking}
            onPick={(id) => {
              setSent(true);
              pickClue(id);
            }}
            onCategory={(id) => {
              setNamed(id);
              setNameOpen(true);
            }}
            className="phone-landscape:col-start-2 phone-landscape:row-span-2 phone-landscape:row-start-1"
          />
          {standings()}
        </div>
      )}
      <Sheet open={nameOpen} onOpenChange={setNameOpen} container={container} title={category?.title ?? 'Category'} description={category?.comment}>
        {category && (
          <p className="p-4 text-base">
            {category.clues.filter((c) => !c.isCompleted).length} of {category.clues.length} clues left
          </p>
        )}
      </Sheet>
      <Sheet open={everyone} onOpenChange={setEveryone} container={container} title="Scores" description="Everyone, highest first.">
        <RankedList players={g.players} meId={me.id} />
      </Sheet>
    </>
  );
}

/* ---------- The clue ---------- */

function ClueStage({ me, buzzer }: { me: Player; buzzer: PhoneBuzzer }) {
  const { gameState: g } = useGame();
  const active = findActive(g);
  if (!active) return null;
  const answering = playerById(g, g.activePlayerId);
  const missed = g.missedPlayerIds ?? [];
  const lastMissed = playerById(g, missed[missed.length - 1]);
  const othersLeft = g.players.some((p) => !missed.includes(p.id));

  let status: React.ReactNode;
  if (answering) status = <AnsweringBar player={answering} you={answering.id === me.id} />;
  else if (buzzer.waitingFor) status = <StatusBar>{buzzer.waitingFor}</StatusBar>;
  else if (g.buzzersOpen && buzzer.state === 'locked') status = <StatusBar>Early press</StatusBar>;
  else if (g.buzzersOpen && othersLeft) {
    status = lastMissed ? <StatusBar tone="bad">{lastMissed.id === me.id ? 'You' : lastMissed.name} missed. Buzzers open again.</StatusBar> : <StatusBar tone="ok">Buzzers are open</StatusBar>;
  } else if (g.buzzersOpen) status = <StatusBar>Everyone has tried. The host reads the response.</StatusBar>;
  else status = <StatusBar>The host is reading the clue</StatusBar>;

  return (
    <div className="flex min-h-0 flex-1 flex-col phone-landscape:flex-row">
      <PhoneClueCard className="flex-1 phone-landscape:min-w-0" category={active.category.title} label={usd(active.clue.value)} text={active.clue.question} media={active.clue.media}>
        <ResponseHint text={g.responseHint} />
        {status}
      </PhoneClueCard>
      <BuzzPad compact state={buzzer.state} hint={buzzer.hint} short={buzzer.short} onPress={buzzer.onPress} />
    </div>
  );
}

function DailyDouble({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const who = playerById(g, g.dailyDoublePlayerId);
  const active = findActive(g);
  if (ddStep(g) !== 'clue' || !who || !active) {
    return <DailyDoubleCard caption={who ? `${who.name} · ${g.dailyDoubleSubmittedWager != null ? 'wager locked' : 'wagering'}` : 'The host is choosing who found it'} />;
  }
  const you = who.id === me.id;
  return (
    <div className="flex min-h-0 flex-1 flex-col phone-landscape:flex-row">
      <PhoneClueCard className="flex-1 phone-landscape:min-w-0" category={active.category.title} label={`Daily Double · ${usd(g.dailyDoubleWager ?? 0)}`} text={active.clue.question} media={active.clue.media}>
        <ResponseHint text={g.responseHint} />
        <AnsweringBar player={who} you={you} />
      </PhoneClueCard>
      <PadNote>{you ? 'Answer out loud. The host will judge.' : `Only ${who.name} answers this one.`}</PadNote>
    </div>
  );
}

/* ---------- Between clues ---------- */

function RoundBreak({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const next = g.round === 'JEOPARDY' ? 'Double Jeopardy! is next' : 'Final Jeopardy! is next';
  const title = `End of ${roundName(g.round)}`;
  if (g.showScoresOnBoard) {
    return (
      <section aria-label="Standings" className="flex min-h-0 flex-1 flex-col bg-board-screen">
        <header className="shrink-0 space-y-2 px-4 py-4 text-center">
          <h2 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard [overflow-wrap:anywhere]">{title}</h2>
          <p className="font-ui text-lg font-bold uppercase tracking-[0.12em] text-studio-200">{next}</p>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RankedList players={g.players} meId={me.id} />
        </div>
      </section>
    );
  }
  return (
    <Centered className="bg-board-screen text-center">
      <Heading>{title}</Heading>
      <p className="font-ui text-lg font-bold uppercase tracking-[0.12em] text-studio-200">{next}</p>
      <p className="text-base leading-snug">
        You have <strong className="font-display text-xl text-white">{usd(me.score)}</strong> · {ordinal(rankOf(g.players, me.id))} of {g.players.length}
      </p>
    </Centered>
  );
}

function FinalReveal({ me }: { me: Player }) {
  const { gameState: g } = useGame();
  const showing = playerById(g, g.activePlayerId);
  const fj = finalClue(g);
  if (showing) {
    const judged = !!showing.isFinalAnswerJudged;
    return (
      <FinalRevealCard
        name={showing.name}
        you={showing.id === me.id}
        answer={showing.finalAnswer?.trim() ? showing.finalAnswer : undefined}
        wager={showing.wager ?? 0}
        verdict={judged && showing.finalAnswerCorrect !== undefined ? (showing.finalAnswerCorrect ? 'correct' : 'incorrect') : undefined}
        total={judged ? showing.score : undefined}
      />
    );
  }
  if (!fj) return null;
  return (
    <PhoneClueCard className="flex-1" category={fj.category.title} label="Final Jeopardy" text={fj.clue.question}>
      <StatusBar>The host reveals players from the lowest score up</StatusBar>
    </PhoneClueCard>
  );
}
