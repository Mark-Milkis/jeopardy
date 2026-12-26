import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border-2 px-4 py-3 has-[>svg]:grid-cols-[1.5rem_1fr] has-[>svg]:gap-x-3 [&>svg]:mt-0.5 [&>svg]:size-6',
  {
    variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        ok: 'border-ok/60 bg-ok/10 text-foreground [&>svg]:text-ok',
        bad: 'border-bad/70 bg-incorrect/20 text-foreground [&>svg]:text-bad',
        warn: 'border-warn/70 bg-gold/15 text-foreground [&>svg]:text-warn',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Alert({ className, variant, ...props }: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="alert-title" className={cn('col-start-2 font-ui text-lg font-bold uppercase leading-tight tracking-[0.04em]', className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="alert-description" className={cn('col-start-2 text-[0.9375rem] text-muted-foreground', className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription };
