import React from 'react';
import { useGame } from '../services/gameService';
import { GamePhase } from '../types';
import { BoardGrid, ClueScreen, ControlBar, DailyDoubleScreen, FinalCategoryScreen, FinalRevealScreen, RoundBreakScreen, ScoreStrip, StandingsScreen, TvFrame, stripLayout } from './jeopardy/board';
import { finalClue, findActive, playerById, roundName, toTv, usd } from '../utils/game';

/**
 * The audience screen, drawn at 16:9 and letterboxed to the window. Scores stay off it unless the host turns on
 * "Show scores on board"; the control bar can be turned off the same way.
 */
const BoardView: React.FC = () => {
  const { gameState: g, isConnected } = useGame();
  const showScores = !!g.showScoresOnBoard;
  const control = g.showControl !== false ? playerById(g, g.controlPlayerId) : null;
  const answering = playerById(g, g.activePlayerId);
  const active = findActive(g);
  const tvPlayers = toTv(g.players);
  const isFinal = g.round === 'FINAL_JEOPARDY';
  const fj = finalClue(g);

  let main: React.ReactNode = null;
  let strip = false;
  let bar = false;

  if (g.categories.length === 0 && g.phase !== GamePhase.GAME_OVER) {
    main = (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqh] bg-board-screen px-[6cqw] text-center">
        <h1 className="text-[17cqh] uppercase leading-[1] tracking-[0.02em] text-gold-bright text-shadow-hard-lg">Jeopardy Pro</h1>
        <p className="animate-lamp font-ui text-[4.4cqh] font-semibold uppercase tracking-[0.18em] text-studio-200 text-shadow-hard">Waiting for the host to start the game</p>
      </div>
    );
  } else {
    switch (g.phase) {
      case GamePhase.BOARD:
        if (isFinal && fj) {
          main = <FinalCategoryScreen category={fj.category.title} note="Place your wagers" />;
        } else {
          strip = showScores;
          bar = !!control;
          main = (
            <BoardGrid
              categories={g.categories.map((c) => ({ id: c.id, title: c.title, clues: c.clues.map((k) => ({ id: k.id, value: k.value, done: k.isCompleted })) }))}
              reserve={(bar ? 6 : 0) + (strip ? stripLayout(g.players.length).height : 0)}
            />
          );
        }
        break;
      case GamePhase.CLUE:
        if (active) {
          main = (
            <ClueScreen
              category={active.category.title}
              label={isFinal ? 'Final Jeopardy' : usd(active.clue.value)}
              text={active.clue.question}
              media={active.clue.media}
              answering={answering?.name}
            />
          );
        }
        strip = showScores && !isFinal;
        break;
      case GamePhase.DAILY_DOUBLE: {
        const dd = playerById(g, g.dailyDoublePlayerId);
        const wager = g.dailyDoubleWager;
        if (active && dd && wager !== null && wager !== undefined) {
          main = <ClueScreen category={active.category.title} label={`Daily Double · ${usd(wager)}`} text={active.clue.question} media={active.clue.media} answering={dd.name} />;
        } else {
          main = <DailyDoubleScreen caption={dd ? `${dd.name} · ${g.dailyDoubleSubmittedWager != null ? 'wager locked' : 'wagering'}` : undefined} />;
        }
        strip = showScores;
        break;
      }
      case GamePhase.ROUND_END: {
        const next = g.round === 'JEOPARDY' ? 'Double Jeopardy! is next' : 'Final Jeopardy! is next';
        main = showScores ? (
          <StandingsScreen title={`End of ${roundName(g.round)}`} subtitle={next} players={tvPlayers} flag="Leader" />
        ) : (
          <RoundBreakScreen title={`End of ${roundName(g.round)}`} next={next} />
        );
        break;
      }
      case GamePhase.FINAL_REVEAL: {
        if (answering) {
          const judged = !!answering.isFinalAnswerJudged;
          main = (
            <FinalRevealScreen
              name={answering.name}
              answer={answering.finalAnswer?.trim() ? answering.finalAnswer : undefined}
              wager={answering.wager ?? 0}
              verdict={judged && answering.finalAnswerCorrect !== undefined ? (answering.finalAnswerCorrect ? 'correct' : 'incorrect') : undefined}
              total={judged ? answering.score : undefined}
              correctResponse={fj?.clue.answer}
            />
          );
        } else if (fj) {
          main = <ClueScreen category={fj.category.title} label="Final Jeopardy" text={fj.clue.question} />;
        }
        break;
      }
      case GamePhase.GAME_OVER:
        main = <StandingsScreen title="Final scores" players={tvPlayers} flag="Winner" />;
        break;
    }
  }

  return (
    <div className="grid h-full w-full cursor-none select-none place-items-center bg-grout">
      <TvFrame className="w-[min(100vw,calc(100dvh*16/9))]">
        <div className="flex h-full flex-col">
          <div className="relative min-h-0 flex-1">{main}</div>
          {bar && control && <ControlBar name={control.name} />}
          {strip && (
            <ScoreStrip
              players={tvPlayers}
              controlId={g.showControl !== false ? g.controlPlayerId : null}
              answeringId={g.activePlayerId ?? (g.phase === GamePhase.DAILY_DOUBLE ? g.dailyDoublePlayerId : null)}
              attemptedIds={g.missedPlayerIds ?? []}
            />
          )}
        </div>
        {!isConnected && (
          <p role="status" className="absolute left-[1.5cqw] top-[1.5cqh] bg-incorrect px-[1.2cqw] py-[0.8cqh] font-ui text-[2.8cqh] font-bold uppercase tracking-[0.12em] text-white">
            Reconnecting to the host
          </p>
        )}
      </TvFrame>
    </div>
  );
};

export default BoardView;
