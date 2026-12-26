import * as React from 'react';

import { cn } from '@/lib/utils';

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-28 border-t border-white/15 py-12 md:py-16">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-8">
        <h2 id={`${id}-h`} className="font-display text-4xl uppercase leading-none tracking-[0.02em] text-gold-bright text-shadow-hard md:text-5xl">
          {title}
        </h2>
        {intro && <p className="mt-4 max-w-[68ch] text-lg leading-relaxed text-studio-200">{intro}</p>}
        <div className="mt-8 space-y-12 md:mt-10 md:space-y-14">{children}</div>
      </div>
    </section>
  );
}

export function Subhead({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-5 max-w-[68ch]', className)}>
      <h3 className="font-ui text-2xl font-bold uppercase leading-none tracking-[0.06em] text-white">{title}</h3>
      {children && <p className="mt-2 text-base leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}

/** A labelled specimen area. A plain rule-bordered block, never a card inside a card. */
export function Panel({ className, paper = false, ...props }: React.ComponentProps<'div'> & { paper?: boolean }) {
  return <div data-slot="panel" className={cn('min-w-0 rounded-lg border p-4 sm:p-6', paper ? 'paper border-rule' : 'border-white/15 bg-studio-900/60', className)} {...props} />;
}

export function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-sm bg-white/10 px-1.5 py-0.5 font-mono text-[0.875em] text-studio-200">{children}</code>;
}
