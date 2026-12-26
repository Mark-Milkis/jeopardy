import * as React from 'react';

/** A tiny History API router. Paths, not hashes, because the style guide uses #section anchors. */
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', fn);
  };
};

export function usePath() {
  return React.useSyncExternalStore(subscribe, () => window.location.pathname.replace(/\/+$/, '') || '/', () => '/');
}

export function navigate(to: string) {
  const url = new URL(to, window.location.href);
  window.history.pushState({}, '', url);
  listeners.forEach((f) => f());
  if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
  else window.scrollTo(0, 0);
}

export function Link({ to, onClick, ...props }: Omit<React.ComponentProps<'a'>, 'href'> & { to: string }) {
  return (
    <a
      {...props}
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || props.target === '_blank') return;
        e.preventDefault();
        navigate(to);
      }}
    />
  );
}

export function useMediaQuery(query: string) {
  return React.useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', fn);
      return () => m.removeEventListener('change', fn);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
