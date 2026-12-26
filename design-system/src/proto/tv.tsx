import { ClueScreen, ControlBar, DailyDoubleScreen, FinalCategoryScreen, FinalRevealScreen, BoardGrid, RoundBreakScreen, ScoreStrip, StandingsScreen, TvFrame, stripLayout } from '@/components/jeopardy/board';
import { money } from '@/components/jeopardy/data';
import { activeCategory, activeClue, playerById, type Game } from '@/game/engine';
import { FINAL } from '@/game/data';
import { useGame } from '@/game/store';

const roundName = (g: Game) => (g.round === 'JEOPARDY' ? 'Jeopardy!' : g.round === 'DOUBLE_JEOPARDY' ? 'Double Jeopardy!' : 'Final Jeopardy!');

/** The audience screen. Reads the shared game; it never shows scores unless the host setting is on. */
export function TvScreen({ className }: { className?: string }) {
  const { game: g } = useGame();
  const showScores = g.settings.showScoresOnBoard;
  const control = g.settings.showControl ? playerById(g, g.controlId) : null;
  const answering = playerById(g, g.activePlayerId);
  const clue = activeClue(g);
  const cat = activeCategory(g);
  const tvPlayers = g.players.map(({ id, name, score }) => ({ id, name, score }));

  let main: React.ReactNode;
  let strip = false;
  let bar = false;

  switch (g.phase) {
    case 'BOARD':
      strip = showScores;
      bar = !!control;
      main = <BoardGrid categories={g.categories} reserve={(bar ? 6 : 0) + (strip ? stripLayout(g.players.length).height : 0)} />;
      break;
    case 'CLUE':
      main = clue && cat && <ClueScreen category={cat.title} label={`$${clue.value}`} text={clue.question} mediaLabel={clue.media} answering={answering?.name} />;
      strip = showScores;
      break;
    case 'DAILY_DOUBLE': {
      const dd = playerById(g, g.dd.playerId);
      if (g.dd.step === 'clue' && clue && cat) {
        main = <ClueScreen category={cat.title} label={`Daily Double · ${money(g.dd.wager ?? 0)}`} text={clue.question} mediaLabel={clue.media} answering={dd?.name} />;
      } else {
        main = <DailyDoubleScreen caption={dd ? `${dd.name} · ${g.dd.step === 'wager' ? 'wagering' : 'selected'}` : undefined} />;
      }
      strip = showScores;
      break;
    }
    case 'ROUND_END': {
      const next = g.round === 'JEOPARDY' ? 'Double Jeopardy! is next' : 'Final Jeopardy! is next';
      main = showScores ? (
        <StandingsScreen title={`End of ${roundName(g)}`} subtitle={next} players={tvPlayers} flag="Leader" />
      ) : (
        <RoundBreakScreen title={`End of ${roundName(g)}`} next={next} />
      );
      break;
    }
    case 'FINAL_JEOPARDY':
      main =
        g.final.step === 'wagers' ? (
          <FinalCategoryScreen category={FINAL.category} note="Place your wagers" />
        ) : (
          <ClueScreen category={FINAL.category} label="Final Jeopardy" text={FINAL.clue} />
        );
      break;
    case 'FINAL_REVEAL': {
      const p = answering;
      main = p ? (
        <FinalRevealScreen name={p.name} answer={p.finalAnswer} wager={p.wager ?? 0} verdict={p.judged ? p.verdict : undefined} total={p.judged ? p.score : undefined} />
      ) : (
        <FinalCategoryScreen category={FINAL.category} note="All responses revealed" />
      );
      break;
    }
    case 'GAME_OVER':
      main = <StandingsScreen title="Final scores" players={tvPlayers} flag="Winner" />;
      break;
  }

  return (
    <TvFrame className={className}>
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">{main}</div>
        {bar && control && <ControlBar name={control.name} />}
        {strip && <ScoreStrip players={tvPlayers} controlId={g.settings.showControl ? g.controlId : null} answeringId={g.activePlayerId ?? (g.phase === 'DAILY_DOUBLE' ? g.dd.playerId : null)} attemptedIds={g.attempted} />}
      </div>
    </TvFrame>
  );
}
