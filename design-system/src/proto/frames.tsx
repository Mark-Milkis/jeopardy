import * as React from 'react';

import { cn } from '@/lib/utils';

/** Phone chrome. A presentation aid for the prototype and guide, not part of the system. */
export function PhoneFrame({ children, className }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'relative mx-auto flex h-[clamp(560px,calc(100dvh-15rem),760px)] w-full max-w-[375px] flex-col overflow-hidden rounded-[1.75rem] border-[6px] border-grout bg-background shadow-sheet',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FrameCaption({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <figcaption className="mx-auto mt-4 max-w-[375px]">
      <p className="font-ui text-lg font-bold uppercase tracking-[0.06em] text-foreground">{title}</p>
      <p className="mt-1 text-[0.9375rem] leading-snug text-muted-foreground">{children}</p>
    </figcaption>
  );
}
