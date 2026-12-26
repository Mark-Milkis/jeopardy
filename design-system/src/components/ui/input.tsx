import * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-11 w-full min-w-0 rounded-md border-2 border-input bg-field px-3 font-sans text-base font-medium text-foreground transition-[border-color,box-shadow] duration-150',
        'placeholder:text-muted-foreground hover:border-foreground/60 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
        'disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-bad aria-invalid:ring-bad/30',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
