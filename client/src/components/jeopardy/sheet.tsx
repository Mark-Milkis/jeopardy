import * as React from 'react';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

/**
 * A bottom sheet that lives inside its host screen instead of covering the whole page, so a phone-sized
 * host panel stays self-contained next to the board and player panels. It is not modal: the other panels stay usable.
 */
export function Sheet({
  open,
  onOpenChange,
  container,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  container: HTMLElement | null;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogPrimitive.Portal container={container ?? undefined}>
        {open && <div className="absolute inset-0 z-40 bg-studio-950/80" onClick={() => onOpenChange(false)} aria-hidden />}
        <DialogPrimitive.Content
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            'absolute inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88%] w-full flex-col rounded-t-xl border-t border-gold-bright bg-studio-900 text-foreground shadow-sheet outline-none sm:max-w-xl',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom',
          )}
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-display text-2xl uppercase leading-none tracking-[0.02em] text-gold-bright">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className={cn('mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground', !description && 'sr-only')}>
                {description ?? title}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close className="-mr-2 -mt-1 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-white transition-colors hover:bg-white/15 [&_svg]:size-6">
              <XIcon />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <footer className="shrink-0 border-t bg-studio-950 p-3">{footer}</footer>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
