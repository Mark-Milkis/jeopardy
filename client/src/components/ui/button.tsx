import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { Loader2Icon } from 'lucide-react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  [
    'relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border-2',
    'font-ui font-bold uppercase leading-none tracking-[0.06em]',
    'transition-[transform,box-shadow,background-color,border-color,filter] duration-150 ease-out',
    'active:translate-y-[2px] disabled:pointer-events-none disabled:opacity-45 aria-busy:cursor-progress',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  ],
  {
    variants: {
      variant: {
        default: 'border-primary bg-primary text-primary-foreground shadow-key hover:brightness-110 active:shadow-key-down',
        secondary: 'border-secondary bg-secondary text-secondary-foreground shadow-key hover:brightness-125 active:shadow-key-down',
        correct: 'border-correct bg-correct text-white shadow-key hover:brightness-[1.15] active:shadow-key-down',
        destructive: 'border-incorrect bg-incorrect text-white shadow-key hover:brightness-[1.15] active:shadow-key-down',
        outline: 'border-foreground/40 bg-transparent text-foreground hover:border-foreground/70 hover:bg-foreground/10',
        'outline-destructive': 'border-bad/60 bg-transparent text-bad hover:border-bad hover:bg-incorrect/25',
        ghost: 'border-transparent bg-transparent text-foreground hover:bg-foreground/10',
        link: 'h-auto border-transparent p-0 text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-9 px-3 text-[0.9375rem]',
        default: 'h-11 px-5 text-[1.0625rem]',
        lg: 'h-14 px-6 text-xl',
        xl: 'h-[4.5rem] px-8 text-2xl',
        icon: 'size-11',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
  };

function Button({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? 'default'}
      data-size={size ?? 'default'}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), loading && 'disabled:opacity-100', className)}
      {...props}
    >
      {asChild ? children : (
        <>
          {loading && <Loader2Icon className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
