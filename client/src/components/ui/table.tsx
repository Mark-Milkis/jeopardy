import * as React from 'react';

import { cn } from '@/lib/utils';

/** Tables collapse into stacked rows below md; give each TableCell a data-label to caption its value. */
function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div data-slot="table-container" className="w-full overflow-hidden rounded-lg border bg-card">
      <table data-slot="table" className={cn('w-full border-collapse text-base max-md:block', className)} {...props} />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('bg-studio-700 max-md:sr-only', className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={cn('max-md:block', className)} {...props} />;
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn('border-b transition-colors last:border-b-0 hover:bg-foreground/5 max-md:block max-md:px-4 max-md:py-3', className)}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn('px-5 py-3 text-left font-ui text-base font-bold uppercase tracking-[0.1em] whitespace-nowrap text-primary', className)}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-5 py-3.5 align-middle [overflow-wrap:anywhere]',
        'max-md:block max-md:px-0 max-md:py-1 max-md:before:mb-0.5 max-md:before:block max-md:before:font-ui max-md:before:text-[0.8125rem] max-md:before:font-bold max-md:before:uppercase max-md:before:tracking-[0.1em] max-md:before:text-muted-foreground max-md:before:content-[attr(data-label)]',
        className,
      )}
      {...props}
    />
  );
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell };
