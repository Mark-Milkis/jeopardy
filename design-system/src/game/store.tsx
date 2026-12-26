import * as React from 'react';

import { createStore, newGame, reduce, type Action, type Game, type GameStore } from './engine';

const GameContext = React.createContext<GameStore | null>(null);

export function GameProvider({ store, children }: { store: GameStore; children: React.ReactNode }) {
  return <GameContext.Provider value={store}>{children}</GameContext.Provider>;
}

export function useGame() {
  const store = React.useContext(GameContext);
  if (!store) throw new Error('useGame needs a GameProvider');
  const game = React.useSyncExternalStore(store.subscribe, store.getState, store.getState);
  return { game, dispatch: store.dispatch };
}

/** The shared store behind the prototype pages. Persisted, so separate windows stay in sync. */
export const mainStore: GameStore = createStore(newGame(3, false), 'practice-game-prototype-v1');

/** An isolated store for a guide frame: seeded with a state, never persisted. */
export function useSeededStore(seed: () => Game): GameStore {
  const ref = React.useRef<GameStore | null>(null);
  if (!ref.current) ref.current = createStore(seed());
  return ref.current;
}

export function SeededGame({ seed, children }: { seed: () => Game; children: React.ReactNode }) {
  const store = useSeededStore(seed);
  return <GameProvider store={store}>{children}</GameProvider>;
}

/** Apply actions in order, for seeded states. */
export function play(start: Game, actions: Action[]): Game {
  return actions.reduce(reduce, start);
}
