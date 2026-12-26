import * as React from 'react';
import { CheckIcon, LockIcon, XIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type BuzzerState = 'waiting' | 'armed' | 'sent' | 'winner' | 'slow' | 'locked';

export const buzzerStates: Record<BuzzerState, { label: string; hint: string; tone: string; badge: React.ReactNode }> = {
  waiting: {
    label: 'Wait',
    hint: 'Host is reading the clue.',
    tone: 'border-input bg-studio-800 text-studio-300 shadow-key',
    badge: <Badge variant="wait">Buzzers closed</Badge>,
  },
  armed: {
    label: 'Buzz!',
    hint: 'Buzzers are open. Tap anywhere on the pad.',
    tone: 'animate-armed border-correct-bright bg-correct text-white shadow-[0_0.6rem_0_#020202]',
    badge: <Badge variant="ok">Buzzers open</Badge>,
  },
  sent: {
    label: 'Sent',
    hint: 'Waiting for the server to confirm.',
    tone: 'border-gold-bright bg-gold-deep text-gold-ink shadow-key',
    badge: <Badge variant="warn">Checking</Badge>,
  },
  winner: {
    label: "You're up",
    hint: 'Answer out loud. The host will judge.',
    tone: 'border-gold-bright bg-gold-bright text-gold-ink shadow-[0_0.6rem_0_#020202]',
    badge: <Badge>You buzzed first</Badge>,
  },
  slow: {
    label: 'Too slow',
    hint: 'Priya buzzed first. You can try again if they miss.',
    tone: 'border-input bg-studio-900 text-studio-300 shadow-key',
    badge: <Badge variant="outline">Not this time</Badge>,
  },
  locked: {
    label: 'Locked out',
    hint: 'Buzzed before the buzzers opened. Back in 0.8 s.',
    tone: 'border-incorrect-bright bg-incorrect text-white shadow-key',
    badge: <Badge variant="bad">Penalty</Badge>,
  },
};

export function BuzzerTile({ state, name = 'Josephine M', score = 800 }: { state: BuzzerState; name?: string; score?: number }) {
  const s = buzzerStates[state];
  return (
    <div className="flex h-[22rem] w-full flex-col overflow-hidden rounded-xl border-2 bg-background">
      <div className="flex items-center justify-between gap-2 border-b bg-studio-900 px-4 py-2.5">
        <span className="truncate font-ui text-lg font-bold uppercase tracking-[0.06em]">{name}</span>
        <span className="font-display text-xl text-white">${score}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex justify-center">{s.badge}</div>
        <button
          type="button"
          disabled={state !== 'armed'}
          aria-label={s.label}
          className={cn(
            'flex min-h-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-[3px] font-display text-5xl uppercase leading-none tracking-[0.02em] transition-transform enabled:cursor-pointer enabled:active:translate-y-1',
            'disabled:cursor-default',
            s.tone,
          )}
        >
          {state === 'locked' && <LockIcon className="size-9" aria-hidden />}
          {state === 'slow' && <XIcon className="size-9" aria-hidden />}
          {state === 'winner' && <CheckIcon className="size-9" aria-hidden />}
          {s.label}
        </button>
        <p className="min-h-10 text-center text-[0.9375rem] leading-snug text-muted-foreground">{s.hint}</p>
      </div>
    </div>
  );
}

export function WagerTile({ max = 800 }: { max?: number }) {
  return (
    <form className="flex h-[22rem] w-full flex-col overflow-hidden rounded-xl border-2 bg-background" onSubmit={(e) => e.preventDefault()}>
      <div className="flex items-center justify-between gap-2 border-b bg-studio-900 px-4 py-2.5">
        <span className="truncate font-ui text-lg font-bold uppercase tracking-[0.06em]">Josephine M</span>
        <span className="font-display text-xl text-white">$800</span>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-4 p-4">
        <div>
          <h4 className="font-display text-3xl uppercase leading-none text-gold-bright text-shadow-hard">Final wager</h4>
          <p className="mt-2 text-base text-muted-foreground">Category: 20th Century English Nobility</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="wager-demo">Your wager (up to ${max})</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xl text-muted-foreground" aria-hidden>
              $
            </span>
            <Input id="wager-demo" inputMode="numeric" defaultValue="500" className="h-14 pl-8 text-right font-display text-2xl" />
          </div>
        </div>
        <Button size="lg" className="w-full">
          Lock wager
        </Button>
      </div>
    </form>
  );
}
