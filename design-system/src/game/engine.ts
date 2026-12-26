import { FINAL, POOL, ROUND_ONE, ROUND_TWO, SAMPLE_SCORES, type CategorySeed } from './data';

/**
 * Pure game rules for the prototype. Mirrors the v2 phases (BOARD, CLUE, DAILY_DOUBLE, ROUND_END,
 * FINAL_JEOPARDY, FINAL_REVEAL, GAME_OVER) with no limit on the number of players.
 * "Control" (the player who picks next) is derived from the last correct answer; the v2 server does not track it yet.
 */

export type Round = 'JEOPARDY' | 'DOUBLE_JEOPARDY' | 'FINAL_JEOPARDY';
export type Phase = 'BOARD' | 'CLUE' | 'DAILY_DOUBLE' | 'ROUND_END' | 'FINAL_JEOPARDY' | 'FINAL_REVEAL' | 'GAME_OVER';
export type FinalStep = 'wagers' | 'clue';
export type DdStep = 'select' | 'wager' | 'clue';

export interface Player {
  id: string;
  name: string;
  score: number;
  connected: boolean;
  wager?: number;
  finalAnswer?: string;
  judged?: boolean;
  verdict?: 'correct' | 'incorrect';
}

export interface Clue {
  id: string;
  value: number;
  question: string;
  answer: string;
  dd: boolean;
  done: boolean;
  media?: string;
}

export interface Category {
  id: string;
  title: string;
  note?: string;
  clues: Clue[];
}

export interface Settings {
  showScoresOnBoard: boolean;
  showControl: boolean;
}

export interface Buzz {
  playerId: string;
  ms: number;
}

export interface Game {
  version: 1;
  round: Round;
  phase: Phase;
  categories: Category[];
  activeClueId: string | null;
  buzzersOpen: boolean;
  armedAt: number | null;
  buzzes: Buzz[];
  activePlayerId: string | null;
  attempted: string[];
  earlyBuzz: Record<string, number>;
  controlId: string | null;
  dd: { step: DdStep; playerId: string | null; wager: number | null };
  final: { step: FinalStep };
  players: Player[];
  longNames: boolean;
  notice: string | null;
  settings: Settings;
}

export type Action =
  | { type: 'reset'; count?: number; long?: boolean }
  | { type: 'setPlayers'; count: number; long: boolean }
  | { type: 'addPlayer'; name: string }
  | { type: 'rejoin'; playerId: string }
  | { type: 'setSetting'; key: keyof Settings; value: boolean }
  | { type: 'adjust'; playerId: string; delta: number }
  | { type: 'openClue'; clueId: string }
  | { type: 'closeClue' }
  | { type: 'skipClue' }
  | { type: 'armBuzzers'; now: number }
  | { type: 'closeBuzzers' }
  | { type: 'buzz'; playerId: string; now: number }
  | { type: 'race'; entries: Buzz[] }
  | { type: 'cancelBuzz'; now: number }
  | { type: 'judge'; correct: boolean; now: number }
  | { type: 'ddSelect'; playerId: string }
  | { type: 'ddWager'; wager: number }
  | { type: 'ddShow' }
  | { type: 'ddBack' }
  | { type: 'endRound' }
  | { type: 'backToBoard' }
  | { type: 'continueRound' }
  | { type: 'startFinal' }
  | { type: 'finalWager'; playerId: string; wager: number }
  | { type: 'finalAnswer'; playerId: string; answer: string }
  | { type: 'finalClue' }
  | { type: 'finalReveals' }
  | { type: 'finalSelect'; playerId: string }
  | { type: 'finalJudge'; correct: boolean }
  | { type: 'finalNext' }
  | { type: 'endGame' }
  | { type: 'fillRound' }
  | { type: 'jumpFinal' };

/* ---------- Construction ---------- */

export function buildBoard(round: Exclude<Round, 'FINAL_JEOPARDY'>): Category[] {
  const seeds: CategorySeed[] = round === 'JEOPARDY' ? ROUND_ONE : ROUND_TWO;
  const step = round === 'JEOPARDY' ? 200 : 400;
  const key = round === 'JEOPARDY' ? 'J' : 'D';
  return seeds.map((s, c) => ({
    id: `${key}${c}`,
    title: s.title,
    note: s.note,
    clues: s.clues.map(([question, answer], i) => ({
      id: `${key}${c}-${i}`,
      value: (i + 1) * step,
      question,
      answer,
      dd: s.dd === i,
      done: false,
      media: s.media === i ? 'Image: state outline map' : undefined,
    })),
  }));
}

export function makePlayers(count: number, long: boolean, prev: Player[] = []): Player[] {
  return Array.from({ length: count }, (_, i) => {
    const base = POOL[i];
    const name = base ? (long ? base.long : base.short) : `Player ${i + 1}`;
    const old = prev[i];
    return old ? { ...old, name } : { id: `p${i + 1}`, name, score: 0, connected: base?.connected ?? true };
  });
}

export const DEFAULT_SETTINGS: Settings = { showScoresOnBoard: false, showControl: true };

export function newGame(count = 3, long = false, settings: Settings = DEFAULT_SETTINGS): Game {
  return {
    version: 1,
    round: 'JEOPARDY',
    phase: 'BOARD',
    categories: buildBoard('JEOPARDY'),
    activeClueId: null,
    buzzersOpen: false,
    armedAt: null,
    buzzes: [],
    activePlayerId: null,
    attempted: [],
    earlyBuzz: {},
    controlId: null,
    dd: { step: 'select', playerId: null, wager: null },
    final: { step: 'wagers' },
    players: makePlayers(count, long),
    longNames: long,
    notice: null,
    settings,
  };
}

/* ---------- Selectors ---------- */

export const allClues = (g: Game) => g.categories.flatMap((c) => c.clues);
export const activeClue = (g: Game) => allClues(g).find((c) => c.id === g.activeClueId) ?? null;
export const activeCategory = (g: Game) => g.categories.find((c) => c.clues.some((k) => k.id === g.activeClueId)) ?? null;
export const cluesLeft = (g: Game) => allClues(g).filter((c) => !c.done).length;
export const playerById = (g: Game, id: string | null) => (id ? g.players.find((p) => p.id === id) ?? null : null);
export const sortedByScore = (ps: Player[]) => [...ps].sort((a, b) => b.score - a.score);
export const revealOrder = (ps: Player[]) => [...ps].sort((a, b) => a.score - b.score);
export const rankOf = (ps: Player[], id: string) => sortedByScore(ps).findIndex((p) => p.id === id) + 1;
export const maxFinalWager = (p: Player) => Math.max(0, p.score);
export const ddMax = (g: Game, p: Player) => Math.max(p.score, g.round === 'JEOPARDY' ? 1000 : 2000);
export const isEligible = (g: Game, id: string) => !!playerById(g, id)?.connected && !g.attempted.includes(id);
export const usd = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/* ---------- Rules ---------- */

const mapPlayers = (ps: Player[], id: string, fn: (p: Player) => Player) => ps.map((p) => (p.id === id ? fn(p) : p));

function clearClue(g: Game): Game {
  return {
    ...g,
    activeClueId: null,
    buzzersOpen: false,
    armedAt: null,
    buzzes: [],
    activePlayerId: null,
    attempted: [],
    earlyBuzz: {},
    dd: { step: 'select', playerId: null, wager: null },
  };
}

function completeClue(g: Game, markDone: boolean, notice: string | null = null): Game {
  const id = g.activeClueId;
  const categories = markDone && id ? g.categories.map((c) => ({ ...c, clues: c.clues.map((k) => (k.id === id ? { ...k, done: true } : k)) })) : g.categories;
  const next = clearClue({ ...g, categories, notice });
  return { ...next, phase: cluesLeft(next) > 0 ? 'BOARD' : 'ROUND_END' };
}

function sanitize(g: Game): Game {
  const ids = new Set(g.players.map((p) => p.id));
  return {
    ...g,
    controlId: g.controlId && ids.has(g.controlId) ? g.controlId : null,
    activePlayerId: g.activePlayerId && ids.has(g.activePlayerId) ? g.activePlayerId : null,
    attempted: g.attempted.filter((id) => ids.has(id)),
    buzzes: g.buzzes.filter((b) => ids.has(b.playerId)),
    dd: g.dd.playerId && !ids.has(g.dd.playerId) ? { step: 'select', playerId: null, wager: null } : g.dd,
  };
}

function withSampleScores(g: Game): Game {
  if (g.players.every((p) => p.score !== 0)) return g;
  const players = g.players.map((p, i) => (p.score === 0 ? { ...p, score: SAMPLE_SCORES[i % SAMPLE_SCORES.length] } : p));
  const leader = sortedByScore(players)[0];
  return { ...g, players, controlId: g.controlId ?? leader?.id ?? null };
}

function startFinal(g: Game): Game {
  return {
    ...clearClue(g),
    round: 'FINAL_JEOPARDY',
    phase: 'FINAL_JEOPARDY',
    final: { step: 'wagers' },
    players: g.players.map((p) => ({ ...p, wager: p.score <= 0 ? 0 : undefined, finalAnswer: undefined, judged: false, verdict: undefined })),
  };
}

export function reduce(g: Game, a: Action): Game {
  switch (a.type) {
    case 'reset':
      return newGame(a.count ?? g.players.length, a.long ?? g.longNames, g.settings);

    case 'setPlayers':
      return sanitize({ ...g, players: makePlayers(a.count, a.long, g.players), longNames: a.long });

    case 'addPlayer': {
      const id = `p${g.players.length + 1}`;
      return { ...g, players: [...g.players, { id, name: a.name.trim() || `Player ${g.players.length + 1}`, score: 0, connected: true }] };
    }

    case 'rejoin':
      return { ...g, players: mapPlayers(g.players, a.playerId, (p) => ({ ...p, connected: true })) };

    case 'setSetting':
      return { ...g, settings: { ...g.settings, [a.key]: a.value } };

    case 'adjust':
      return { ...g, players: mapPlayers(g.players, a.playerId, (p) => ({ ...p, score: p.score + a.delta })) };

    case 'openClue': {
      if (g.phase !== 'BOARD') return g;
      const clue = allClues(g).find((c) => c.id === a.clueId);
      if (!clue || clue.done) return g;
      const base = { ...clearClue(g), notice: null };
      if (clue.dd) return { ...base, activeClueId: clue.id, phase: 'DAILY_DOUBLE', dd: { step: 'select', playerId: g.controlId, wager: null } };
      return { ...base, activeClueId: clue.id, phase: 'CLUE' };
    }

    case 'closeClue':
      return g.phase === 'CLUE' || g.phase === 'DAILY_DOUBLE' ? completeClue(g, false) : g;

    case 'skipClue': {
      if (g.phase !== 'CLUE' && g.phase !== 'DAILY_DOUBLE') return g;
      const missed = g.attempted.length > 0 ? `Nobody answered correctly. The response was ${activeClue(g)?.answer ?? 'unknown'}` : 'Clue skipped. No scores changed.';
      return completeClue(g, true, missed);
    }

    case 'armBuzzers':
      return g.phase === 'CLUE' && !g.activePlayerId ? { ...g, buzzersOpen: true, armedAt: a.now, buzzes: [] } : g;

    case 'closeBuzzers':
      return g.phase === 'CLUE' && !g.activePlayerId ? { ...g, buzzersOpen: false, armedAt: null } : g;

    case 'buzz': {
      if (g.phase !== 'CLUE' || !isEligible(g, a.playerId)) return g;
      if (a.now < (g.earlyBuzz[a.playerId] ?? 0)) return g;
      if (!g.buzzersOpen && !g.activePlayerId) return { ...g, earlyBuzz: { ...g.earlyBuzz, [a.playerId]: a.now + 1000 } };
      const ms = Math.max(0, a.now - (g.armedAt ?? a.now));
      if (g.buzzersOpen && !g.activePlayerId) return { ...g, buzzes: [{ playerId: a.playerId, ms }], activePlayerId: a.playerId, buzzersOpen: false };
      const first = g.buzzes[0];
      if (g.activePlayerId && first && !g.buzzes.some((b) => b.playerId === a.playerId) && ms - first.ms <= 500) {
        return { ...g, buzzes: [...g.buzzes, { playerId: a.playerId, ms }].sort((x, y) => x.ms - y.ms) };
      }
      return g;
    }

    case 'race': {
      if (g.phase !== 'CLUE' || !g.buzzersOpen || g.activePlayerId) return g;
      const buzzes = a.entries.filter((e) => isEligible(g, e.playerId)).sort((x, y) => x.ms - y.ms);
      return buzzes.length ? { ...g, buzzes, activePlayerId: buzzes[0].playerId, buzzersOpen: false } : g;
    }

    case 'cancelBuzz':
      return g.phase === 'CLUE' && g.activePlayerId ? { ...g, activePlayerId: null, buzzes: [], buzzersOpen: true, armedAt: a.now } : g;

    case 'judge': {
      const clue = activeClue(g);
      if (!clue) return g;
      if (g.phase === 'DAILY_DOUBLE' && g.dd.step === 'clue' && g.dd.playerId) {
        const wager = g.dd.wager ?? 0;
        const delta = wager * (a.correct ? 1 : -1);
        const who = playerById(g, g.dd.playerId)?.name ?? 'Player';
        const players = mapPlayers(g.players, g.dd.playerId, (p) => ({ ...p, score: p.score + delta }));
        return completeClue({ ...g, players, controlId: g.dd.playerId }, true, `${who} ${a.correct ? 'won' : 'lost'} ${usd(wager)} on the Daily Double. ${who} picks next.`);
      }
      if (g.phase !== 'CLUE' || !g.activePlayerId) return g;
      const id = g.activePlayerId;
      const who = playerById(g, id)?.name ?? 'Player';
      if (a.correct) {
        const players = mapPlayers(g.players, id, (p) => ({ ...p, score: p.score + clue.value }));
        return completeClue({ ...g, players, controlId: id }, true, `${who} +${usd(clue.value)}. ${who} picks next.`);
      }
      const players = mapPlayers(g.players, id, (p) => ({ ...p, score: p.score - clue.value }));
      const attempted = [...g.attempted, id];
      const anyLeft = players.some((p) => p.connected && !attempted.includes(p.id));
      return { ...g, players, attempted, activePlayerId: null, buzzes: [], buzzersOpen: anyLeft, armedAt: anyLeft ? a.now : null };
    }

    case 'ddSelect':
      return g.phase === 'DAILY_DOUBLE' ? { ...g, dd: { step: 'wager', playerId: a.playerId, wager: null } } : g;

    case 'ddWager': {
      const p = playerById(g, g.dd.playerId);
      if (g.phase !== 'DAILY_DOUBLE' || !p) return g;
      return { ...g, dd: { ...g.dd, wager: Math.min(ddMax(g, p), Math.max(5, Math.round(a.wager))) } };
    }

    case 'ddShow':
      return g.phase === 'DAILY_DOUBLE' && g.dd.wager !== null ? { ...g, dd: { ...g.dd, step: 'clue' } } : g;

    case 'ddBack':
      return g.phase === 'DAILY_DOUBLE' ? { ...g, dd: { step: 'select', playerId: g.controlId, wager: null } } : g;

    case 'endRound':
      return g.phase === 'BOARD' ? { ...clearClue(g), phase: 'ROUND_END' } : g;

    case 'backToBoard':
      return g.phase === 'ROUND_END' && cluesLeft(g) > 0 ? { ...g, phase: 'BOARD' } : g;

    case 'continueRound':
      if (g.phase !== 'ROUND_END') return g;
      return g.round === 'JEOPARDY' ? { ...clearClue(g), round: 'DOUBLE_JEOPARDY', phase: 'BOARD', categories: buildBoard('DOUBLE_JEOPARDY') } : startFinal(g);

    case 'startFinal':
      return g.phase === 'BOARD' || g.phase === 'ROUND_END' ? startFinal(g) : g;

    case 'finalWager':
      return g.phase === 'FINAL_JEOPARDY' && g.final.step === 'wagers'
        ? { ...g, players: mapPlayers(g.players, a.playerId, (p) => ({ ...p, wager: Math.min(maxFinalWager(p), Math.max(0, Math.round(a.wager))) })) }
        : g;

    case 'finalAnswer':
      return g.phase === 'FINAL_JEOPARDY' && g.final.step === 'clue'
        ? { ...g, players: mapPlayers(g.players, a.playerId, (p) => ({ ...p, finalAnswer: a.answer.trim() || undefined })) }
        : g;

    case 'finalClue':
      return g.phase === 'FINAL_JEOPARDY' ? { ...g, final: { step: 'clue' } } : g;

    case 'finalReveals': {
      if (g.phase !== 'FINAL_JEOPARDY') return g;
      return { ...g, phase: 'FINAL_REVEAL', activePlayerId: revealOrder(g.players).find((p) => !p.judged)?.id ?? null };
    }

    case 'finalSelect':
      return g.phase === 'FINAL_REVEAL' ? { ...g, activePlayerId: a.playerId } : g;

    case 'finalJudge': {
      const id = g.activePlayerId;
      const p = playerById(g, id);
      if (g.phase !== 'FINAL_REVEAL' || !id || !p || p.judged) return g;
      const delta = (p.wager ?? 0) * (a.correct ? 1 : -1);
      const players = mapPlayers(g.players, id, (q) => ({ ...q, score: q.score + delta, judged: true, verdict: a.correct ? 'correct' : 'incorrect' }));
      return { ...g, players };
    }

    case 'finalNext':
      return g.phase === 'FINAL_REVEAL' ? { ...g, activePlayerId: revealOrder(g.players).find((p) => !p.judged)?.id ?? null } : g;

    case 'endGame':
      return g.phase === 'FINAL_REVEAL' || g.phase === 'FINAL_JEOPARDY' ? { ...g, phase: 'GAME_OVER', activePlayerId: null } : g;

    case 'fillRound': {
      if (g.phase !== 'BOARD' && g.phase !== 'ROUND_END') return g;
      const categories = g.categories.map((c) => ({ ...c, clues: c.clues.map((k) => ({ ...k, done: true })) }));
      return { ...withSampleScores({ ...clearClue(g), categories }), phase: 'ROUND_END' };
    }

    case 'jumpFinal': {
      if (g.phase === 'GAME_OVER' || g.phase === 'FINAL_JEOPARDY' || g.phase === 'FINAL_REVEAL') return g;
      return startFinal(withSampleScores(clearClue(g)));
    }
  }
}

/* ---------- Store ---------- */

export interface GameStore {
  getState: () => Game;
  dispatch: (a: Action) => void;
  subscribe: (fn: () => void) => () => void;
}

/** A tiny external store. With a persist key it survives reloads and syncs across browser windows. */
export function createStore(initial: Game, persistKey?: string): GameStore {
  let state = initial;
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());
  const parse = (raw: string | null): Game | null => {
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as Game;
      return v && v.version === 1 ? v : null;
    } catch {
      return null;
    }
  };
  if (persistKey && typeof window !== 'undefined') {
    state = parse(window.localStorage.getItem(persistKey)) ?? initial;
    window.addEventListener('storage', (e) => {
      if (e.key !== persistKey) return;
      const next = parse(e.newValue);
      if (next) {
        state = next;
        notify();
      }
    });
  }
  return {
    getState: () => state,
    dispatch: (a) => {
      const next = reduce(state, a);
      if (next === state) return;
      state = next;
      if (persistKey) {
        try {
          window.localStorage.setItem(persistKey, JSON.stringify(state));
        } catch {
          /* storage unavailable: keep working in memory */
        }
      }
      notify();
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

export { FINAL };
