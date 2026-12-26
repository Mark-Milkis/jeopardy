import { SAMPLE_SCORES } from './data';
import { newGame, reduce, revealOrder, type Action, type Game, type Settings } from './engine';
import { FINAL_GUESSES } from './data';

/** Seeded game states for the style guide, built from the same rules the prototype runs on. */

const NOW = 1_000_000;
const DONE = ['J0-1', 'J1-0', 'J2-0', 'J3-1', 'J3-2', 'J4-0', 'J1-1', 'J5-1'];

const run = (g: Game, ...actions: Action[]) => actions.reduce(reduce, g);

/** A board part-way through round one: eight clues played, varied scores, last correct player in control. */
export function midGame(count = 3, long = false, settings?: Partial<Settings>): Game {
  const base = newGame(count, long, { showScoresOnBoard: false, showControl: true, ...settings });
  const categories = base.categories.map((c) => ({ ...c, clues: c.clues.map((k) => (DONE.includes(k.id) ? { ...k, done: true } : k)) }));
  const players = base.players.map((p, i) => ({ ...p, score: SAMPLE_SCORES[i % SAMPLE_SCORES.length] }));
  return { ...base, categories, players, controlId: count >= 3 ? 'p3' : 'p1' };
}

export const picked = (g: Game, clueId = 'J0-0') => run(g, { type: 'openClue', clueId });

/** Buzzers open and three players raced; the fastest is answering. */
export function judging(g: Game, clueId = 'J0-0') {
  const ids = g.players.filter((p) => p.connected).map((p) => p.id);
  const pick = [ids[0], ids[Math.min(3, ids.length - 1)], ids[Math.min(1, ids.length - 1)]].filter((v, i, a) => a.indexOf(v) === i);
  return run(picked(g, clueId), { type: 'armBuzzers', now: NOW }, { type: 'race', entries: pick.map((playerId, i) => ({ playerId, ms: [212, 291, 455][i] })) });
}

export const armed = (g: Game, clueId = 'J0-0') => run(picked(g, clueId), { type: 'armBuzzers', now: NOW });

export const ddSelect = (g: Game) => picked(g, 'J2-2');
export const ddWager = (g: Game) => run(ddSelect(g), { type: 'ddSelect', playerId: g.controlId ?? 'p1' });
export const ddClue = (g: Game) => run(ddWager(g), { type: 'ddWager', wager: 600 }, { type: 'ddShow' });

export const roundEnd = (g: Game) => run(g, { type: 'fillRound' });

export function finalWagers(g: Game, locked = 2) {
  let s = run(g, { type: 'jumpFinal' });
  s.players.slice(0, locked).forEach((p) => {
    s = run(s, { type: 'finalWager', playerId: p.id, wager: Math.max(0, Math.round((p.score * 0.5) / 100) * 100) });
  });
  return s;
}

export function finalClue(g: Game, answered = 2) {
  let s = run(finalWagersAll(g), { type: 'finalClue' });
  s.players.slice(0, answered).forEach((p, i) => {
    s = run(s, { type: 'finalAnswer', playerId: p.id, answer: FINAL_GUESSES[i % FINAL_GUESSES.length] });
  });
  return s;
}

function finalWagersAll(g: Game) {
  let s = run(g, { type: 'jumpFinal' });
  s.players.forEach((p) => {
    s = run(s, { type: 'finalWager', playerId: p.id, wager: Math.max(0, Math.round((p.score * 0.4) / 100) * 100) });
  });
  return s;
}

export function finalReveal(g: Game, judged = 1) {
  let s = finalClue(g, g.players.length);
  s = run(s, { type: 'finalReveals' });
  for (let i = 0; i < judged; i += 1) {
    s = run(s, { type: 'finalJudge', correct: i % 2 === 0 }, { type: 'finalNext' });
  }
  return s;
}

export function finalVerdict(g: Game, correct = true) {
  return run(run(finalClue(g, g.players.length), { type: 'finalReveals' }), { type: 'finalJudge', correct });
}

export function gameOver(g: Game) {
  let s = finalClue(g, g.players.length);
  s = run(s, { type: 'finalReveals' });
  revealOrder(s.players).forEach((_, i) => {
    s = run(s, { type: 'finalJudge', correct: i % 3 !== 0 }, { type: 'finalNext' });
  });
  return run(s, { type: 'endGame' });
}
