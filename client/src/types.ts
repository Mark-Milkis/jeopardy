export enum GamePhase {
  BOARD = 'BOARD',
  CLUE = 'CLUE',
  DAILY_DOUBLE = 'DAILY_DOUBLE',
  ROUND_END = 'ROUND_END',
  FINAL_JEOPARDY = 'FINAL_JEOPARDY',
  FINAL_REVEAL = 'FINAL_REVEAL',
  GAME_OVER = 'GAME_OVER'
}

export enum BuzzerStatus {
  IDLE = 'IDLE',      // Default state
  LOCKED = 'LOCKED',  // Reading, waiting for a head start, or serving a lockout
  ARMED = 'ARMED',    // Host opened buzzers, can buzz
  WINNER = 'WINNER',  // This player buzzed first
  LOSER = 'LOSER'     // Someone else buzzed first
}

export interface Boosts {
  headStartMs?: 0 | 500 | 1000 | 2000;
  lockoutMs?: null | 2000 | 1000 | 500 | 0; // null restores the room setting; 0 ignores early presses
  wrongAnswer?: 'full' | 'half' | 'free' | 'floor';
  hint?: boolean;
}

export interface Player {
  id: string;
  name: string;
  score: number;
  buzzerStatus: BuzzerStatus;
  boosts?: Boosts;
  buzzerOpensAt?: number; // Server time for this player, only during a buzz race
  avatar?: string;
  lockedOutUntil?: number; // Timestamp for early buzz penalty
  wager?: number; // Final Jeopardy wager. Boards and phones get it only for their own player, until the reveal shows each player
  finalAnswer?: string; // Same for the Final Jeopardy response
  finalWagerLocked?: boolean; // Boards and phones: this player has locked a Final wager (the amount is held back)
  finalAnswerLocked?: boolean; // Boards and phones: this player has locked a Final response (the text is held back)
  isFinalAnswerJudged?: boolean;
  finalAnswerCorrect?: boolean; // Verdict on the Final Jeopardy response, set when judged
  isConnected?: boolean; // Whether player's socket is currently connected
  socketId?: string; // Current socket ID (for backend tracking)
}

export interface Clue {
  id: string;
  categoryId: string;
  value: number;
  // Boards and phones get a clue's text, media and Daily Double flag only once the host (or the player in control) opens it
  question?: string;
  answer?: string; // Host sockets only
  isDailyDouble?: boolean;
  isCompleted: boolean;
  tripleStumper?: boolean; // Was a triple stumper in the actual show
  media?: string[]; // URLs to images/audio (proxied through /media/*)
}

export interface Category {
  id: string;
  title: string;
  comment?: string; // Host explainer/note
  clues: Clue[];
}

export type GameRound = 'JEOPARDY' | 'DOUBLE_JEOPARDY' | 'FINAL_JEOPARDY';

/** A library game held on the server ('host:loadGame'). rounds counts the categories in each round. */
export interface LoadedGameInfo {
  id: string;
  title: string;
  rounds: Record<GameRound, number>;
}

/** A clue's correct response, shown on every phone for a few seconds after the clue closes (phones-only rooms). */
export interface Reveal {
  clueId: string;
  answer: string;
  until: number; // Server time the card ends; the server clears it, so phones just show it while it is in the state
  playerId: string | null; // Who answered: the player judged correct, or the Daily Double player. null when nobody got it
  correct: boolean | null;
  amount: number; // What the answer was worth: the clue value, or the Daily Double wager
  dailyDouble?: boolean;
}

export interface GameState {
  gameId: string;
  locked: boolean;
  hostAwayUntil: number | null;
  phase: GamePhase;
  round: GameRound;
  categories: Category[];
  activeClueId: string | null;
  responseHint?: string; // Only on the eligible player's own device
  incorrectCost?: number; // Host's preview while judging a regular clue
  buzzersOpen: boolean;
  activePlayerId: string | null; // The player currently answering
  players: Player[];
  lastBuzzTime: number;
  earlyBuzzPenaltyDuration: number; // Duration in ms to lock out early buzzers
  dailyDoublePlayerId?: string | null;
  dailyDoubleWager?: number | null; // Confirmed by the host; the clue shows once this is set
  dailyDoubleSubmittedWager?: number | null; // Locked by the player on their device ('player:submitDailyDoubleWager'), waiting for the host
  showScoresOnBoard?: boolean; // Host setting: scores on the audience board (default off)
  showControl?: boolean; // Host setting: show who has control of the board (default on)
  phonesOnly?: boolean; // Host setting: no shared board. Every phone shows the board, the clue and the results (default off)
  playerPicks?: boolean; // Host setting, phones-only rooms: the player in control picks the next clue on their phone (default off)
  controlPlayerId?: string | null; // Last player to answer correctly
  missedPlayerIds?: string[]; // Players who missed the current clue; they cannot buzz again until the next clue
  lastReveal?: Reveal | null; // Phones-only rooms: the correct response of the clue just played
  armTimestamp?: number | null; // Server time when buzzers were last armed
  loadedGame?: LoadedGameInfo | null; // Set while a library game is loaded; the server starts its later rounds, so they survive a host refresh
}

// Initial Data Mock
export const INITIAL_CATEGORIES: Category[] = Array.from({ length: 6 }).map((_, i) => ({
  id: `cat-${i}`,
  title: [
    "HISTORY", "SCIENCE", "GEOGRAPHY", "LITERATURE", "POP CULTURE", "POTPOURRI"
  ][i],
  comment: i % 2 === 0 ? "Read the preamble for this category." : undefined,
  clues: Array.from({ length: 5 }).map((__, j) => ({
    id: `clue-${i}-${j}`,
    categoryId: `cat-${i}`,
    value: (j + 1) * 200,
    question: `This is a sample question for $${(j + 1) * 200} in category ${i + 1}.`,
    answer: `What is Answer ${i}-${j}?`,
    isDailyDouble: Math.random() > 0.95, // Rare chance
    isCompleted: false
  }))
}));