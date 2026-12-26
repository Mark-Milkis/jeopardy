import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  [
    'inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5',
    'font-ui text-[0.8125rem] font-bold uppercase leading-5 tracking-[0.06em]',
    "[&>svg]:pointer-events-none [&>svg]:size-3.5",
  ],
  {
    variants: {
      variant: {
        default: 'border-primary bg-primary text-primary-foreground',
        secondary: 'border-secondary bg-secondary text-secondary-foreground',
        outline: 'border-input text-muted-foreground',
        wait: 'border-dashed border-input text-muted-foreground',
        ok: 'border-ok/60 bg-ok/15 text-ok',
        bad: 'border-bad/60 bg-incorrect/25 text-bad',
        warn: 'border-warn/60 bg-gold/20 text-warn',
        dd: 'border-dd bg-dd text-white',
        media: 'border-media/60 bg-media/15 text-media',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
