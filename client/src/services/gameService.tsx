import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode, PropsWithChildren } from 'react';
import { Boosts, GameState, GamePhase, Category, GameRound } from '../types';
import { io, Socket } from 'socket.io-client';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useNow } from '@/hooks/useMedia';
import { convertLegacyGame } from '../utils/legacyGameConverter';
import { nextRound } from '../utils/game';

interface GameContextType {
  gameState: GameState;
  isConnected: boolean;
  currentPlayerId: string | null;
  serverNow: () => number;
  // Last server-side refusal (name taken, player not found...) or host info. Screens show it inline instead of an alert.
  notice: string | null;
  noticeTone: 'error' | 'info';
  dismissNotice: () => void;
  // Player Actions
  joinGame: (name: string) => void;
  rejoinAs: (playerId: string) => void;
  buzz: (playerId: string) => void;
  submitWager: (playerId: string, amount: number) => void; // Final Jeopardy wager
  submitDailyDoubleWager: (playerId: string, amount: number) => void; // Daily Double wager from the player's device
  submitFinalAnswer: (playerId: string, answer: string) => void;
  pickClue: (clueId: string) => void; // Phones-only rooms with "Let the player in control pick": the player in control opens a clue
  // Host Actions
  openClue: (clueId: string) => void;
  closeClue: () => void;
  armBuzzers: () => void;
  handleJudgment: (correct: boolean) => void; // For the active buzzer
  cancelBuzz: () => void; // Reset active buzzer without penalty
  updateScore: (playerId: string, delta: number) => void;
  updateBoosts: (playerId: string, boosts: Boosts) => void;
  skipClue: () => void;
  returnToBoard: () => void; // Undo opening a clue nobody has answered yet
  resetGame: (keepPlayers?: boolean) => void;
  startDoubleJeopardy: () => void;
  startFinalJeopardy: () => void;
  startJeopardy: () => void;
  updateSettings: (settings: Partial<GameState>) => void;
  revealPlayerFinal: (playerId: string) => void; // Set active player during Final Reveal
  setFinalRevealPhase: () => void;
  setDailyDoubleConfig: (playerId: string | null, wager: number | null) => void;
  resolveDailyDouble: (correct: boolean) => void;
  loadGameFromApi: (gameId: string, mode?: RoomMode) => Promise<string>; // mode only applies when this creates the room
  endRound: () => void;
  continueFromRoundEnd: () => void; // Start the next round, or end the game when no round is left
  backToBoardFromRoundEnd: () => void; // Reopen the current round's board
  endGame: () => void;
  // Player Management
  removePlayer: (playerId: string) => void;
  renamePlayer: (playerId: string, newName: string) => void;
  addPlayer: (playerName: string) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

// Helper to generate categories
const generateCategories = (round: GameRound): Category[] => {
  if (round === 'FINAL_JEOPARDY') {
    return [{
      id: 'final-cat',
      title: 'FINAL JEOPARDY',
      comment: 'Ask players to make their wagers now.',
      clues: [{
        id: 'final-clue',
        categoryId: 'final-cat',
        value: 0,
        question: 'This famous algorithm is used to sort lists efficiently.',
        answer: 'What is Quicksort?',
        isDailyDouble: false,
        isCompleted: false
      }]
    }];
  }

  const isDouble = round === 'DOUBLE_JEOPARDY';
  const multiplier = isDouble ? 2 : 1;
  const prefix = isDouble ? 'DJ' : 'J';

  return Array.from({ length: 6 }).map((_, i) => ({
    id: `${prefix}-cat-${i}`,
    title: `${isDouble ? 'DOUBLE ' : ''}CATEGORY ${i + 1}`,
    comment: i === 0 ? "A note about this specific category." : undefined,
    clues: Array.from({ length: 5 }).map((__, j) => ({
      id: `${prefix}-clue-${i}-${j}`,
      categoryId: `${prefix}-cat-${i}`,
      value: (j + 1) * 200 * multiplier,
      question: `${round} Question for $${(j + 1) * 200 * multiplier}`,
      answer: `Answer ${i}-${j}`,
      // Ensure roughly 2 DDs in Double Jeopardy, 1 in Single
      isDailyDouble: Math.random() > (isDouble ? 0.9 : 0.95), 
      isCompleted: false
    }))
  }));
};

export const hostStorageKey = (code: string) => `jeopardy:${code}:host`;
export function useLibraryRoot() {
  const { code } = useParams();
  return code ? `/host/${code}` : '';
}

function connect() {
  // In development Vite proxies the current origin, including phones on the LAN.
  return io(import.meta.env.DEV ? window.location.origin : import.meta.env.VITE_SOCKET_URL || window.location.origin, {
    transports: ['websocket', 'polling'], forceNew: true
  });
}

/** How a room is played, chosen when the host creates it and switched later from the Game menu. */
export type RoomMode = { phonesOnly?: boolean; playerPicks?: boolean };

export async function createRoom(load?: (socket: Socket, code: string) => Promise<void>, mode?: RoomMode) {
  const socket = connect();
  try {
    const result: { ok: true; gameId: string; hostKey: string } | { ok: false; reason: string } =
      await socket.timeout(8000).emitWithAck('game:create', { settings: mode ?? {} });
    if (result.ok === false) throw new Error(result.reason);
    localStorage.setItem(hostStorageKey(result.gameId), result.hostKey);
    if (load) await load(socket, result.gameId);
    return result.gameId;
  } finally {
    socket.disconnect();
  }
}

function HostAway({ until }: { until: number }) {
  const now = useNow(true, 1000);
  const minutes = Math.max(0, Math.ceil((until - now) / 60_000));
  return (
    <p role="status" className="host-away shrink-0 bg-gold-bright px-3 py-2 text-center font-ui text-lg font-bold leading-tight text-gold-ink">
      Host disconnected. {minutes ? `The game closes in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.` : 'The game is closing.'}
    </p>
  );
}

type GameProviderProps = PropsWithChildren<{
  roomId?: string;
  role?: 'host' | 'player' | 'board';
  seat?: string;
  scheduleBuzz?: (send: () => void) => void;
}>;

export const GameProvider = ({ children, roomId = '', role = 'player', seat, scheduleBuzz }: GameProviderProps) => {
  const storage = seat ? sessionStorage : localStorage;
  const playerKey = `jeopardy:${roomId}:player:${seat ?? 'self'}`;
  const currentGameId = roomId;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const privateLink = useRef(role === 'host' ? params.get('key') : null);
  const [failure, setFailure] = useState<string | null>(null);
  const [ready, setReady] = useState(!roomId);
  const socketRef = useRef<Socket | null>(null);

  // Clock synchronisation — keeps an estimate of (serverTime - clientTime) so
  // that buzz events carry a server-equivalent timestamp for fair arbitration.
  const clockOffsetRef = useRef<number>(0);
  const serverNow = useCallback(() => Date.now() + clockOffsetRef.current, []);
  const syncCompleteRef = useRef<boolean>(false);
  
  const [gameState, setGameState] = useState<GameState>({
    gameId: roomId,
    locked: false,
    hostAwayUntil: null,
    phase: GamePhase.BOARD,
    round: 'JEOPARDY',
    categories: [],
    activeClueId: null,
    buzzersOpen: false,
    activePlayerId: null,
    players: [],
    lastBuzzTime: 0,
    earlyBuzzPenaltyDuration: 3000,
    dailyDoublePlayerId: null,
    dailyDoubleWager: null,
  });

  const [isConnected, setIsConnected] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'error' | 'info'>('error');
  const noticeTimerRef = useRef<number | undefined>(undefined);
  const dismissNotice = useCallback(() => {
    window.clearTimeout(noticeTimerRef.current);
    setNotice(null);
  }, []);
  // Setters and the ref are stable, so the socket listeners registered once below can call this safely.
  // Confirmations clear themselves after a while; errors stay until dismissed.
  const say = (text: string, tone: 'error' | 'info' = 'error') => {
    window.clearTimeout(noticeTimerRef.current);
    setNotice(text);
    setNoticeTone(tone);
    if (tone === 'info') {
      noticeTimerRef.current = window.setTimeout(() => setNotice((n) => (n === text ? null : n)), 10000);
    }
  };
  const [currentPlayerId, setCurrentPlayerId] = useState<string | null>(null);

  // Initialize Socket.IO connection
  useEffect(() => {
    if (!roomId) return;
    const socket = connect();
    socketRef.current = socket;
    let activeId: string | null = null;
    const stop = (reason: string) => {
      setFailure(reason);
      socket.disconnect();
    };

    // Run 3 ping-pong rounds and store the median clock offset so that buzz
    // events can carry a server-equivalent timestamp for fair winner arbitration.
    const syncClock = async () => {
      const samples: number[] = [];
      for (let i = 0; i < 3; i++) {
        const clientTime = Date.now();
        const result = await new Promise<{ serverTime: number }>((resolve) => {
          socket.once('sync:pong', resolve);
          socket.emit('sync:ping', { clientTime, seq: i });
        });
        const rtt = Date.now() - clientTime;
        samples.push(result.serverTime - (clientTime + rtt / 2));
      }
      samples.sort((a, b) => a - b);
      clockOffsetRef.current = samples[1]; // median of 3
      syncCompleteRef.current = true;
      console.log('[ClockSync] offset:', clockOffsetRef.current, 'ms');
    };

    // Re-sync periodically, but only when buzzers are idle to avoid adding
    // socket traffic during the latency-sensitive buzzer window.
    const resyncInterval = setInterval(() => {
      if (!socket.connected) return;
      // Access buzzersOpen via a ref snapshot is not straightforward from inside
      // the effect closure, so we simply re-sync; the overhead is minimal (3 RTTs).
      syncClock().catch(() => {});
    }, 60_000);

    socket.on('connect', () => {
      console.log('[Socket] ✓ Connected to Socket.IO server, socket.id:', socket.id);
      // Reset clock sync state and re-synchronise on every (re)connect
      syncCompleteRef.current = false;
      clockOffsetRef.current = 0;
      syncClock().catch(() => {});

      const credentials = role === 'host' ? { hostKey: privateLink.current || localStorage.getItem(hostStorageKey(roomId)) }
        : role === 'player' ? { playerKey: storage.getItem(playerKey) } : {};
      socket.timeout(8000).emit('game:join', { gameId: roomId, role, ...credentials },
        (err: Error | null, result: { ok: boolean; playerId?: string; reason: string }) => {
          if (!socket.connected) return;
          if (err) return stop('The game server did not answer. Refresh to reconnect.');
          if (!result.ok) return stop(result.reason);
          if (privateLink.current) {
            localStorage.setItem(hostStorageKey(roomId), privateLink.current);
            privateLink.current = null;
            navigate({ search: '' }, { replace: true });
          }
          activeId = result.playerId ?? null;
          setCurrentPlayerId(activeId);
          setIsConnected(true);
        });
    });

    socket.on('disconnect', () => {
      console.log('[Socket] ✗ Disconnected from Socket.IO server');
      setIsConnected(false);
    });
    
    socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error);
    });

    socket.on('game:closed', ({ reason }) => stop(`Game closed. ${reason}`));
    socket.on('game:denied', ({ reason }) => say(reason));
    socket.on('player:replaced', () => stop('Your seat is open in another tab. Refresh to play here instead.'));

    socket.on('gameState:update', (newGameState: GameState) => {
      if (activeId && !newGameState.players.some(p => p.id === activeId)) {
        storage.removeItem(playerKey);
        activeId = null;
        setCurrentPlayerId(null);
      }
      setGameState(newGameState);
      setReady(true);
    });

    socket.on('player:joined', ({ playerId, playerKey: key }: { playerId: string; playerKey: string }) => {
      dismissNotice();
      activeId = playerId;
      setCurrentPlayerId(playerId);
      storage.setItem(playerKey, key);
    });

    // Early buzz penalty notification
    socket.on('player:earlyBuzz', ({ playerId, penaltyDuration }) => {
      console.log(`Player ${playerId} buzzed early! Locked out for ${penaltyDuration}ms`);
    });

    // Lockout notification
    socket.on('player:lockedOut', ({ playerId, remainingTime }) => {
      console.log(`Player ${playerId} is locked out for ${remainingTime}ms`);
    });
    
    // Join failed notification
    socket.on('player:joinFailed', ({ reason }) => {
      console.error('Failed to join game:', reason);
      say(`Could not join: ${reason}`);
    });
    
    // Rejoin failed notification
    socket.on('player:rejoinFailed', ({ reason }) => {
      console.error('Failed to rejoin as player:', reason);
      say(`Could not rejoin: ${reason}`);
    });

    // Daily Double wager refused by the server (out of range, or the host already showed the clue)
    socket.on('player:dailyDoubleWagerRejected', ({ reason }) => {
      say(`Wager not accepted. ${reason}`);
    });
    
    // Host add player failed
    socket.on('host:addPlayerFailed', ({ reason }) => {
      console.error('Failed to add player:', reason);
      say(`Could not add the player: ${reason}`);
    });
    
    // Host rename player failed
    socket.on('host:renamePlayerFailed', ({ playerId, reason }) => {
      console.error('Failed to rename player:', playerId, reason);
      say(`Could not rename the player: ${reason}`);
    });

    return () => {
      clearInterval(resyncInterval);
      window.clearTimeout(noticeTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId, role, storage, playerKey, dismissNotice]);

  // --- Player Actions ---

  const joinGame = useCallback((name: string) => {
    socketRef.current?.emit('player:join', { playerName: name });
  }, []);

  const buzz = useCallback((playerId: string) => {
    console.log('buzz called:', playerId, 'socket?', !!socketRef.current);
    if (!socketRef.current) return;
    // Include a server-equivalent timestamp so the server can arbitrate fairly
    // when two clients buzz within the arbitration window. Only sent after the
    // clock sync completes; server falls back to its own time otherwise.
    const buzzTimestamp = syncCompleteRef.current
      ? Date.now() + clockOffsetRef.current
      : undefined;
    const send = () => socketRef.current?.emit('player:buzz', { gameId: currentGameId, playerId, buzzTimestamp });
    if (scheduleBuzz) scheduleBuzz(send);
    else send();
  }, [currentGameId, scheduleBuzz]);

  const submitWager = useCallback((playerId: string, amount: number) => {
    if (!socketRef.current) return;
    socketRef.current.emit('player:submitWager', { gameId: currentGameId, playerId, amount });
  }, [currentGameId]);

  const submitDailyDoubleWager = useCallback((playerId: string, amount: number) => {
    if (!socketRef.current) return;
    socketRef.current.emit('player:submitDailyDoubleWager', { gameId: currentGameId, playerId, amount });
  }, [currentGameId]);

  const submitFinalAnswer = useCallback((playerId: string, answer: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit('player:submitFinalAnswer', { gameId: currentGameId, playerId, answer });
  }, [currentGameId]);

  // A refusal comes back as 'game:denied', which shows as the notice line
  const pickClue = useCallback((clueId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit('player:pickClue', { gameId: currentGameId, clueId });
  }, [currentGameId]);

  // --- Host Actions ---

  const openClue = useCallback((clueId: string) => {
    console.log('openClue called:', clueId, 'socket?', !!socketRef.current);
    if (!socketRef.current) return;
    socketRef.current.emit('host:openClue', { gameId: currentGameId, clueId });
  }, [currentGameId]);

  const closeClue = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:closeClue', { gameId: currentGameId });
  }, [currentGameId]);

  const armBuzzers = useCallback(() => {
    console.log('armBuzzers called, socket?', !!socketRef.current);
    if (!socketRef.current) return;
    socketRef.current.emit('host:armBuzzers', { gameId: currentGameId });
  }, [currentGameId]);

  const handleJudgment = useCallback((correct: boolean) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:handleJudgment', { gameId: currentGameId, correct });
  }, [currentGameId]);

  const setDailyDoubleConfig = useCallback((playerId: string | null, wager: number | null) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:setDailyDoubleConfig', { gameId: currentGameId, playerId, wager });
  }, [currentGameId]);

  const resolveDailyDouble = useCallback((correct: boolean) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:resolveDailyDouble', { gameId: currentGameId, correct });
  }, [currentGameId]);

  const cancelBuzz = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:cancelBuzz', { gameId: currentGameId });
  }, [currentGameId]);

  const updateScore = useCallback((playerId: string, delta: number) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:updateScore', { gameId: currentGameId, playerId, delta });
  }, [currentGameId]);

  const updateBoosts = useCallback((playerId: string, boosts: Boosts) => {
    socketRef.current?.emit('host:updateBoosts', { gameId: currentGameId, playerId, boosts });
  }, [currentGameId]);

  const skipClue = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:skipClue', { gameId: currentGameId });
  }, [currentGameId]);

  const returnToBoard = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:returnToBoard', { gameId: currentGameId });
  }, [currentGameId]);

  const resetGame = useCallback((keepPlayers = false) => {
    if (!socketRef.current) return;
    // The server drops any loaded game too
    socketRef.current.emit('host:resetGame', { gameId: currentGameId, keepPlayers });
  }, [currentGameId]);

  // A loaded game is held on the server, so its rounds start without categories (this also survives a host refresh).
  // Without one, the round is generated sample data.
  const startRound = useCallback((round: GameRound) => {
    if (!socketRef.current) return;
    const categories = gameState.loadedGame ? undefined : generateCategories(round);
    socketRef.current.emit('host:startRound', { gameId: currentGameId, round, categories });
  }, [currentGameId, gameState.loadedGame]);

  const startDoubleJeopardy = useCallback(() => startRound('DOUBLE_JEOPARDY'), [startRound]);

  const startFinalJeopardy = useCallback(() => startRound('FINAL_JEOPARDY'), [startRound]);

  const startJeopardy = useCallback(() => {
    if (!socketRef.current) return;
    // A sample round always sends its own categories, which replaces any loaded game
    socketRef.current.emit('host:startRound', {
      gameId: currentGameId,
      round: 'JEOPARDY',
      categories: generateCategories('JEOPARDY')
    });
  }, [currentGameId]);

  const setFinalRevealPhase = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:setFinalRevealPhase', { gameId: currentGameId });
  }, [currentGameId]);

  const revealPlayerFinal = useCallback((playerId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:revealPlayerFinal', { gameId: currentGameId, playerId });
  }, [currentGameId]);

  const updateSettings = useCallback((settings: Partial<GameState>) => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:updateSettings', { gameId: currentGameId, settings });
  }, [currentGameId]);

  const loadGameFromApi = useCallback(async (gameId: string, mode?: RoomMode) => {
    const response = await fetch(`/api/games/${gameId}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch game: ${response.statusText}`);
    }
    const legacyGameData = await response.json();
    const categories = convertLegacyGame(legacyGameData);
    const rounds = {
      JEOPARDY: categories.filter(c => c.id.startsWith('j-')),
      DOUBLE_JEOPARDY: categories.filter(c => c.id.startsWith('dj-')),
      FINAL_JEOPARDY: categories.filter(c => c.id.startsWith('fj-'))
    };
    const title: string = legacyGameData.game_title || `Game ${gameId}`;

    async function load(socket: Socket, code: string) {
      const result: { ok: boolean; reason?: string; players?: number } = await socket.timeout(8000)
        .emitWithAck('host:loadGame', { gameId: code, game: { id: gameId, title }, rounds });
      if (!result.ok) throw new Error(result.reason || 'The game server could not load this game');
      const kept = result.players ?? 0;
      if (currentGameId) say(
        kept > 0
          ? `Loaded ${title}. ${kept} ${kept === 1 ? 'player stays' : 'players stay'} in, with scores reset to $0.`
          : `Loaded ${title}. Players can join now.`,
        'info'
      );
    }
    if (!currentGameId) return createRoom(load, mode);
    if (!socketRef.current?.connected) throw new Error('Not connected to the game server');
    await load(socketRef.current, currentGameId);
    return currentGameId;
  }, [currentGameId]);

  const endRound = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:endRound', { gameId: currentGameId });
  }, [currentGameId]);

  const continueFromRoundEnd = useCallback(() => {
    if (!socketRef.current) return;
    const next = nextRound(gameState);
    if (next) {
      startRound(next);
    } else {
      // No round left (a loaded game without Double or Final Jeopardy!)
      socketRef.current.emit('host:endGame', { gameId: currentGameId });
    }
  }, [currentGameId, gameState, startRound]);

  const backToBoardFromRoundEnd = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:continueFromRoundEnd', { gameId: currentGameId });
  }, [currentGameId]);

  const endGame = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit('host:endGame', { gameId: currentGameId });
  }, [currentGameId]);

  // --- Player Management Actions ---
  
  const rejoinAs = useCallback((playerId: string) => {
    socketRef.current?.emit('player:rejoinAs', { playerId });
  }, []);
  
  const removePlayer = useCallback((playerId: string) => {
    console.log('removePlayer called:', playerId, 'socket?', !!socketRef.current);
    if (!socketRef.current) return;
    socketRef.current.emit('host:removePlayer', { gameId: currentGameId, playerId });
  }, [currentGameId]);
  
  const renamePlayer = useCallback((playerId: string, newName: string) => {
    console.log('renamePlayer called:', playerId, newName, 'socket?', !!socketRef.current);
    if (!socketRef.current) return;
    socketRef.current.emit('host:renamePlayer', { gameId: currentGameId, playerId, newName });
  }, [currentGameId]);
  
  const addPlayer = useCallback((playerName: string) => {
    console.log('addPlayer called:', playerName, 'socket?', !!socketRef.current);
    if (!socketRef.current) return;
    socketRef.current.emit('host:addPlayer', { gameId: currentGameId, playerName });
  }, [currentGameId]);

  if (failure || !ready) return (
    <main className="room-status flex h-full flex-col items-center justify-center gap-5 bg-stage p-5 text-center">
      <h1 className="font-display text-3xl uppercase text-gold-bright">Game {roomId}</h1>
      <p role={failure ? 'alert' : 'status'} className="max-w-sm text-lg">{failure || 'Connecting to the game…'}</p>
      <Button asChild variant="outline"><Link to="/">Back to home</Link></Button>
    </main>
  );

  return (
    <GameContext.Provider value={{
      gameState,
      isConnected,
      notice,
      noticeTone,
      dismissNotice,
      currentPlayerId,
      joinGame,
      rejoinAs,
      buzz,
      submitWager,
      submitDailyDoubleWager,
      submitFinalAnswer,
      pickClue,
      openClue,
      closeClue,
      armBuzzers,
      handleJudgment,
      cancelBuzz,
      updateScore,
      updateBoosts,
      serverNow,
      skipClue,
      returnToBoard,
      resetGame,
      startDoubleJeopardy,
      startFinalJeopardy,
      startJeopardy,
      updateSettings,
      setFinalRevealPhase,
      revealPlayerFinal,
      setDailyDoubleConfig,
      resolveDailyDouble,
      loadGameFromApi,
      endRound,
      continueFromRoundEnd,
      backToBoardFromRoundEnd,
      endGame,
      removePlayer,
      renamePlayer,
      addPlayer
    }}>
      {roomId && role !== 'host' ? (
        <div className="room-shell flex h-full flex-col">
          {gameState.hostAwayUntil && <HostAway until={gameState.hostAwayUntil} />}
          <div className="min-h-0 flex-1">{children}</div>
        </div>
      ) : children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used within a GameProvider");
  return context;
};