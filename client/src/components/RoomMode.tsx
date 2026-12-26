import * as React from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

/**
 * How a room is played: with a TV (or laptop) showing the board, or on phones alone, where every phone shows the board,
 * the clue and the results. The host picks when creating the game and can switch any time from the Game menu.
 */
export function RoomModeChoice({ phonesOnly, onChange, className }: { phonesOnly: boolean; onChange: (phonesOnly: boolean) => void; className?: string }) {
  const hint = React.useId();
  return (
    <div className={cn('space-y-2', className)}>
      <ToggleGroup
        type="single"
        value={phonesOnly ? 'phones' : 'tv'}
        onValueChange={(value) => value && onChange(value === 'phones')}
        aria-label="How you play"
        aria-describedby={hint}
        className="flex w-full"
      >
        <ToggleGroupItem value="tv">Play with a TV</ToggleGroupItem>
        <ToggleGroupItem value="phones">Phones only</ToggleGroupItem>
      </ToggleGroup>
      <p id={hint} className="text-[0.9375rem] leading-snug text-muted-foreground">
        {phonesOnly
          ? 'No shared screen. Every phone shows the board, the clue and the results, in the same room or on a video call.'
          : 'The board goes on a TV or a laptop. Phones are the buzzers.'}
      </p>
    </div>
  );
}
