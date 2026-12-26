import * as React from 'react';
import { Loader2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Shared shell for the browsing and editing screens: set-blue header on top, a scrolling page under it. */
export function Page({ title, subtitle, actions, children }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-stage text-foreground">
      <header className="shrink-0 border-b bg-studio-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="font-display text-3xl uppercase leading-none tracking-[0.02em] text-gold-bright text-shadow-hard sm:text-4xl [overflow-wrap:anywhere]">{title}</h1>
            {subtitle && <p className="mt-2 text-base leading-snug text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</div>
      </main>
    </div>
  );
}

export function LoadingState({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-20 text-center text-base text-muted-foreground">
      <Loader2Icon className="size-10 animate-spin text-gold-bright" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

export function ErrorState({ title, children, onRetry }: { title: string; children: React.ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-bad/60 bg-incorrect/20 p-5">
      <h2 className="font-display text-2xl uppercase leading-none text-bad">{title}</h2>
      <p className="mt-2 text-base leading-snug [overflow-wrap:anywhere]">{children}</p>
      {onRetry && (
        <Button variant="outline" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card px-6 py-14 text-center">
      <h2 className="font-display text-2xl uppercase leading-none text-gold-bright">{title}</h2>
      {children && <p className="mx-auto mt-2 max-w-md text-base leading-snug text-muted-foreground">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** A status line for the result of an action. On the paper surface it reads as dark text on a tinted band. */
export function StatusLine({ tone, children, onDismiss, className }: { tone: 'ok' | 'warn' | 'error'; children: React.ReactNode; onDismiss?: () => void; className?: string }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-base leading-snug text-foreground',
        tone === 'ok' && 'border-ok/50 bg-ok/10',
        tone === 'warn' && 'border-warn/60 bg-gold/20',
        tone === 'error' && 'border-bad/60 bg-incorrect/15',
        className,
      )}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="shrink-0 cursor-pointer font-ui text-base font-bold uppercase tracking-[0.06em] underline underline-offset-4">
          Dismiss
        </button>
      )}
    </p>
  );
}
