export function keepScreenAwake() {
  if (!navigator.wakeLock) return;

  let lock: WakeLockSentinel | null = null;
  let disposed = false;
  let pending = false;
  let retryOnReturn = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let nextGesture = 0;

  function onRelease() {
    lock = null;
    // Don't spin if the OS immediately revokes each new lock.
    if (document.visibilityState === 'visible') {
      retryTimer = setTimeout(request, 1000);
    }
  }

  function release() {
    clearTimeout(retryTimer);
    if (!lock) return;
    lock.removeEventListener('release', onRelease);
    lock.release().catch(err => console.warn('[useWakeLock] Release failed:', err));
    lock = null;
  }

  async function request() {
    if (disposed || pending || lock || document.visibilityState !== 'visible') return;
    clearTimeout(retryTimer);
    pending = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      if (disposed || document.visibilityState !== 'visible') release();
      else if (lock.released) onRelease();
      else lock.addEventListener('release', onRelease, { once: true });
    } catch (err) {
      console.warn('[useWakeLock] Request failed:', err);
    } finally {
      pending = false;
      if (retryOnReturn) {
        retryOnReturn = false;
        void request();
      }
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState !== 'visible') return release();
    nextGesture = 0;
    if (pending) retryOnReturn = true;
    else void request();
  }

  function onGesture() {
    if (lock || pending || performance.now() < nextGesture) return;
    nextGesture = performance.now() + 5000;
    void request();
  }

  // Let React StrictMode's setup/cleanup replay finish before requesting a lock.
  queueMicrotask(request);
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('keydown', onGesture, true);
  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('pointerdown', onGesture, true);
    document.removeEventListener('keydown', onGesture, true);
    release();
  };
}
