import * as React from 'react';
import { ZapIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { Boosts, Player } from '@/types';
import { Sheet } from './sheet';

export function BoostMark() {
  return <ZapIcon aria-label="Boosted" role="img" className="inline-block size-[1em] shrink-0 fill-current align-[-0.08em]" />;
}

const headStarts = [0, 500, 1000, 2000] as const;
const costs = ['full', 'half', 'free', 'floor'] as const;
const costLabels = { full: 'Full value', half: 'Half value', free: 'No loss', floor: 'Stop at $0' };
const selectStyle = 'h-11 min-w-0 rounded-md border-2 border-input bg-field px-2 text-base text-foreground focus-visible:outline-ring';

export function BoostControls({ player, update }: { player: Player; update: (id: string, changes: Boosts) => void }) {
  const { id, boosts } = player;
  const uid = React.useId();
  return (
    <fieldset aria-label={`Boosts for ${player.name}`} className="min-w-0 space-y-1">
      <div className="grid grid-cols-[1fr_minmax(7.5rem,1fr)] items-center gap-2">
        <Label htmlFor={`${uid}-start`}>Head start</Label>
        <select id={`${uid}-start`} className={selectStyle} value={boosts?.headStartMs ?? 0}
          onChange={e => update(id, { headStartMs: headStarts[e.target.selectedIndex] })}>
          {headStarts.map(ms => <option key={ms} value={ms}>{ms ? `${ms / 1000} s` : 'None'}</option>)}
        </select>
        <Label htmlFor={`${uid}-cost`}>Wrong answers</Label>
        <select id={`${uid}-cost`} className={selectStyle} value={boosts?.wrongAnswer ?? 'full'}
          onChange={e => update(id, { wrongAnswer: costs[e.target.selectedIndex] })}>
          {costs.map(cost => <option key={cost} value={cost}>{costLabels[cost]}</option>)}
        </select>
      </div>
      <p className="text-sm text-muted-foreground">Wagers always count in full.</p>
      <Label className="min-h-11 cursor-pointer justify-between text-foreground">
        Short lockout
        <span className="ml-auto text-muted-foreground">0.5 s</span>
        <Switch aria-label="Short lockout" checked={!!boosts?.shortLockout} onCheckedChange={shortLockout => update(id, { shortLockout })} />
      </Label>
      <Label className="min-h-11 cursor-pointer justify-between text-foreground">
        First-letter hint
        <Switch aria-label="First-letter hint" checked={!!boosts?.hint} onCheckedChange={hint => update(id, { hint })} />
      </Label>
    </fieldset>
  );
}

export function ResponseHint({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="max-h-24 shrink-0 overflow-y-auto px-3 py-2 text-center font-ui text-lg font-bold leading-snug text-gold-bright">
      <span className="mr-2 text-sm uppercase tracking-wider">Hint</span>
      <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</span>
    </p>
  );
}

function explain(b: Boosts) {
  return [
    b.headStartMs && `Buzzer opens ${b.headStartMs / 1000} s early.`,
    b.shortLockout && 'Early presses cost at most 0.5 s.',
    b.wrongAnswer === 'half' && 'Misses cost half the clue value.',
    b.wrongAnswer === 'free' && 'Misses cost nothing.',
    b.wrongAnswer === 'floor' && 'Misses stop at $0. No loss if already below $0.',
    b.hint && 'Private first-letter hint with blanks.',
  ].filter(Boolean).join(' ');
}

export function PhoneBoosts({ me, players, container }: { me: Player; players: Player[]; container: HTMLElement | null }) {
  const [open, setOpen] = React.useState(false);
  const boosted = players.filter(p => p.boosts);
  if (!boosted.length) return null;
  return (
    <>
      <Button variant="ghost" className="ml-auto gap-1 px-2 text-gold-bright" onClick={() => setOpen(true)}>
        {me.boosts && <BoostMark />} Boosts
      </Button>
      <Sheet open={open} onOpenChange={setOpen} container={container} title="Player boosts" description="Wagers always count in full.">
        <ul className="divide-y">
          {[me, ...boosted.filter(p => p.id !== me.id)].map(p => (
            <li key={p.id} className="space-y-1 p-4">
              <h3 className="font-ui text-lg font-bold uppercase text-gold-bright [overflow-wrap:anywhere]">
                {p.boosts && <BoostMark />} {p.id === me.id ? 'You' : p.name}
              </h3>
              <p>{p.boosts ? explain(p.boosts) : 'No boosts.'}</p>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
