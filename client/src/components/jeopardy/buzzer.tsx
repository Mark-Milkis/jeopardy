import * as React from 'react';
import { CheckIcon, LockIcon, XIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type BuzzerState = 'waiting' | 'armed' | 'sent' | 'winner' | 'slow' | 'locked' | 'out' | 'offline';

/** One look per buzzer state. Colour is never the only signal: every state has its own word, badge and icon. */
const states: Record<BuzzerState, { label: string; tone: string; badge: React.ReactNode; icon?: React.ReactNode }> = {
  waiting: {
    label: 'Wait',
    tone: 'border-input bg-studio-800 text-studio-300 shadow-key',
    badge: <Badge variant="wait">Buzzers closed</Badge>,
  },
  armed: {
    label: 'Buzz!',
    tone: 'animate-armed border-correct-bright bg-correct text-white shadow-[0_0.6rem_0_#020202]',
    badge: <Badge variant="ok">Buzzers open</Badge>,
  },
  sent: {
    label: 'Sent',
    tone: 'border-gold-bright bg-gold-deep text-gold-ink shadow-key',
    badge: <Badge variant="warn">Checking</Badge>,
  },
  winner: {
    label: "You're up",
    tone: 'border-gold-bright bg-gold-bright text-gold-ink shadow-[0_0.6rem_0_#020202]',
    badge: <Badge>You buzzed first</Badge>,
    icon: <CheckIcon className="size-9" aria-hidden />,
  },
  slow: {
    label: 'Too slow',
    tone: 'border-input bg-studio-900 text-studio-300 shadow-key',
    badge: <Badge variant="outline">Not this time</Badge>,
    icon: <XIcon className="size-9" aria-hidden />,
  },
  locked: {
    label: 'Locked out',
    tone: 'border-incorrect-bright bg-incorrect text-white shadow-key',
    badge: <Badge variant="bad">Penalty</Badge>,
    icon: <LockIcon className="size-9" aria-hidden />,
  },
  out: {
    label: 'Out',
    tone: 'border-input bg-studio-900 text-studio-300 shadow-key',
    badge: <Badge variant="outline">You answered</Badge>,
    icon: <XIcon className="size-9" aria-hidden />,
  },
  offline: {
    label: 'Offline',
    tone: 'border-input bg-studio-800 text-studio-300 shadow-key',
    badge: <Badge variant="warn">Reconnecting</Badge>,
  },
};

/** The big buzz pad. Only the waiting (early buzz) and armed states can be pressed. */
export function BuzzPad({ state, hint, onPress }: { state: BuzzerState; hint: string; onPress?: () => void }) {
  const s = states[state];
  const press = state === 'waiting' || state === 'armed';
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <div className="flex justify-center">{s.badge}</div>
      <button
        type="button"
        disabled={!press}
        onClick={onPress}
        aria-label={s.label}
        className={cn(
          'flex min-h-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-[3px] font-display text-5xl uppercase leading-none tracking-[0.02em] transition-transform enabled:cursor-pointer enabled:active:translate-y-1 disabled:cursor-default',
          s.tone,
        )}
      >
        {s.icon}
        {s.label}
      </button>
      <p className="min-h-10 text-center text-[0.9375rem] leading-snug text-muted-foreground" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}
