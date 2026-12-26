import * as React from 'react';
import { Label as LabelPrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex select-none items-center gap-2 font-ui text-[0.9375rem] font-bold uppercase leading-none tracking-[0.08em] text-muted-foreground peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Label };
