import * as React from 'react';

const KEY = 'practice-game-prototype-viewer-v1';
const subs = new Set<() => void>();
let current: string | null = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    current = e.newValue;
    subs.forEach((f) => f());
  });
}

/** Which player this browser window is playing as. Kept apart from the game so each window can be a different player. */
export function useViewer() {
  const id = React.useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    () => current,
    () => null,
  );
  const set = React.useCallback((next: string | null) => {
    current = next;
    try {
      if (next) window.localStorage.setItem(KEY, next);
      else window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    subs.forEach((f) => f());
  }, []);
  return [id, set] as const;
}

/** Re-renders on an interval while `active`. For countdowns only. */
export function useNow(active: boolean, every = 100) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(t);
  }, [active, every]);
  return now;
}
