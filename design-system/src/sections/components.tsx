import * as React from 'react';
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, PlayIcon, Trash2Icon, XCircleIcon } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Panel, Subhead } from '@/components/guide';
import { categories } from '@/components/jeopardy/data';
import { cn } from '@/lib/utils';

type Variant = NonNullable<React.ComponentProps<typeof Button>['variant']>;

const variants: { variant: Variant; label: string; role: string }[] = [
  { variant: 'default', label: 'Open buzzers', role: 'The one primary action on a screen' },
  { variant: 'secondary', label: 'Proceed', role: 'Supporting forward action' },
  { variant: 'correct', label: 'Correct', role: 'Judge: right answer' },
  { variant: 'destructive', label: 'Incorrect', role: 'Judge: wrong, or a destructive confirm' },
  { variant: 'outline', label: 'Back to board', role: 'Neutral, reversible' },
  { variant: 'outline-destructive', label: 'Skip clue', role: 'Risky but recoverable' },
  { variant: 'ghost', label: 'Cancel buzz', role: 'Low emphasis, in a bar' },
  { variant: 'link', label: 'Edit game', role: 'Inline, in text' },
];

const states: { key: string; label: string; props: React.ComponentProps<typeof Button> & { 'data-demo'?: string } }[] = [
  { key: 'rest', label: 'Rest', props: {} },
  { key: 'hover', label: 'Hover', props: { 'data-demo': 'hover' } },
  { key: 'active', label: 'Pressed', props: { 'data-demo': 'active' } },
  { key: 'focus', label: 'Focus', props: { 'data-demo': 'focus' } },
  { key: 'disabled', label: 'Disabled', props: { disabled: true } },
  { key: 'loading', label: 'Loading', props: { loading: true } },
];

export function ButtonMatrix() {
  return (
    <div>
      <Subhead title="Buttons">
        Chunky keys: a hard black edge under filled variants that closes when pressed. Uppercase condensed labels, 44px minimum height, 72px for the host's main control. Focus is a 3px gold ring, always visible.
      </Subhead>
      <div className="overflow-x-auto rounded-lg border border-white/20">
        <table className="w-full min-w-[58rem] border-collapse text-left">
          <thead className="bg-studio-700 font-ui text-base uppercase tracking-[0.08em] text-gold-bright">
            <tr>
              <th className="sticky left-0 z-10 bg-studio-700 px-4 py-2.5 font-bold">Variant</th>
              {states.map((s) => (
                <th key={s.key} className="px-3 py-2.5 font-bold">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => (
              <tr key={v.variant} className="border-t border-white/10">
                <th scope="row" className="sticky left-0 z-10 bg-studio-950 px-4 py-3 text-left align-middle">
                  <span className="block font-ui text-lg font-bold uppercase tracking-[0.06em]">{v.variant}</span>
                  <span className="block max-w-44 text-[0.8125rem] font-normal leading-snug text-muted-foreground">{v.role}</span>
                </th>
                {states.map((s) => (
                  <td key={s.key} className="px-3 py-3">
                    <Button variant={v.variant} {...s.props}>
                      {v.label}
                    </Button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[0.9375rem] text-muted-foreground">Hover, pressed and focus columns are forced with a data attribute so they can be seen without a pointer; real use goes through the native states.</p>
    </div>
  );
}

export function ButtonSizes() {
  return (
    <div>
      <Subhead title="Button sizes" />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-5">
        {(
          [
            ['sm', '36px, dense tables only'],
            ['default', '44px'],
            ['lg', '56px, form submit'],
            ['xl', '72px, host main control'],
          ] as const
        ).map(([size, note]) => (
          <div key={size} className="space-y-2">
            <Button size={size}>{size === 'xl' ? 'Open buzzers' : 'Lock wager'}</Button>
            <p className="font-mono text-[0.8125rem] text-muted-foreground">
              {size} · {note}
            </p>
          </div>
        ))}
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button size="icon" variant="outline" aria-label="Delete">
              <Trash2Icon />
            </Button>
            <Button size="icon-sm" variant="outline" aria-label="Preview">
              <PlayIcon />
            </Button>
          </div>
          <p className="font-mono text-[0.8125rem] text-muted-foreground">icon 44px · icon-sm 36px</p>
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-[0.875rem] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FormSpecimen({ paper = false }: { paper?: boolean }) {
  const id = React.useId();
  return (
    <Panel paper={paper} className="space-y-5">
      <h4 className="font-ui text-xl font-bold uppercase tracking-[0.06em]">{paper ? 'On paper: modals, editor, lists' : 'On the set: host and player'}</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Game title">
          <Input placeholder="Friday night practice" />
        </Field>
        <Field label="Focused">
          <Input defaultValue="Potpourri" data-demo="focus" />
        </Field>
        <Field label="Error" hint="Every clue needs a response.">
          <Input defaultValue="" aria-invalid placeholder="Response" />
        </Field>
        <Field label="Disabled">
          <Input defaultValue="Locked after start" disabled />
        </Field>
      </div>
      <Field label="Clue text">
        <Textarea defaultValue="In his 1616 will, this playwright left his wife Anne his second-best bed." />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Season">
          <Select defaultValue="s43">
            <SelectTrigger aria-label="Season">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="s43">Season 43 (2026)</SelectItem>
              <SelectItem value="s42">Season 42 (2025)</SelectItem>
              <SelectItem value="s41">Season 41, long archive title (2024)</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Wager">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xl text-muted-foreground" aria-hidden>
              $
            </span>
            <Input inputMode="numeric" defaultValue="1,000" aria-label="Wager" className="pl-8 text-right font-display text-xl" />
          </div>
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-1">
        <div className="flex min-h-11 items-center gap-3">
          <Checkbox id={`${id}-dd`} defaultChecked />
          <Label htmlFor={`${id}-dd`} className="text-base normal-case tracking-normal text-foreground">
            Daily Double
          </Label>
        </div>
        <div className="flex min-h-11 items-center gap-3">
          <Switch id={`${id}-sw`} defaultChecked />
          <Label htmlFor={`${id}-sw`} className="text-base normal-case tracking-normal text-foreground">
            Sound effects
          </Label>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <ToggleGroup type="single" defaultValue="dj" aria-label="Round">
          <ToggleGroupItem value="j">J!</ToggleGroupItem>
          <ToggleGroupItem value="dj">DJ!</ToggleGroupItem>
          <ToggleGroupItem value="fj">FJ</ToggleGroupItem>
        </ToggleGroup>
        <Tabs defaultValue="editor" className="gap-0">
          <TabsList>
            <TabsTrigger value="editor">Editor</TabsTrigger>
            <TabsTrigger value="import">Import</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </Panel>
  );
}

export function BadgesRow() {
  return (
    <div>
      <Subhead title="Badges and status">State is never colour alone: every badge carries a word, and some an icon.</Subhead>
      <div className="flex flex-wrap gap-3">
        <Badge>Host</Badge>
        <Badge variant="secondary">Round 2</Badge>
        <Badge variant="outline">Draft</Badge>
        <Badge variant="wait">Waiting</Badge>
        <Badge variant="ok">Connected</Badge>
        <Badge variant="warn">Checking</Badge>
        <Badge variant="bad">Offline</Badge>
        <Badge variant="dd">Daily Double</Badge>
        <Badge variant="media">Image</Badge>
      </div>
    </div>
  );
}

export function Surfaces() {
  return (
    <div className="space-y-12">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <Subhead title="Card">The standard container for a game or a list item. Never nested.</Subhead>
          <Card>
            <CardHeader>
              <CardTitle>Friday night practice</CardTitle>
              <CardDescription>6 categories · 61 clues · saved 2 days ago</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Badge variant="ok">Complete</Badge>
                <Badge variant="media">3 images</Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Button>Host game</Button>
              <Button variant="outline">Preview</Button>
              <Button variant="ghost">Edit</Button>
            </CardFooter>
          </Card>
        </div>
        <div className="space-y-3">
          <Subhead title="Alerts">Title and plain next step. Icon plus text, never colour alone.</Subhead>
          <Alert variant="ok">
            <CheckCircle2Icon aria-hidden />
            <AlertTitle>Game saved</AlertTitle>
            <AlertDescription>It is now in your library.</AlertDescription>
          </Alert>
          <Alert variant="warn">
            <AlertTriangleIcon aria-hidden />
            <AlertTitle>One wager is missing</AlertTitle>
            <AlertDescription>Marcus has not locked a wager. You can still show the clue.</AlertDescription>
          </Alert>
          <Alert variant="bad">
            <XCircleIcon aria-hidden />
            <AlertTitle>Connection lost</AlertTitle>
            <AlertDescription>Reconnecting. Your game is safe on the server.</AlertDescription>
          </Alert>
          <Alert>
            <InfoIcon aria-hidden />
            <AlertTitle>Tip</AlertTitle>
            <AlertDescription>Daily Doubles are only visible on the host screen.</AlertDescription>
          </Alert>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-3">
          <Subhead title="Progress" />
          <Progress value={66} aria-label="2 of 3 wagers locked" />
          <p className="text-[0.9375rem] text-muted-foreground">2 of 3 wagers locked</p>
        </div>
        <div className="space-y-3">
          <Subhead title="Skeleton" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-6 w-1/2" />
        </div>
        <div className="space-y-3">
          <Subhead title="Tooltip" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Delete clue">
                <Trash2Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete clue</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div>
        <Subhead title="Dialog">Paper sheet with a blue header and a gold rule. Full screen on phones, centered from 640px.</Subhead>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">Open sample dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Preview game</DialogTitle>
              <DialogDescription>Friday night practice · 6 categories</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <ul className="divide-y">
                {categories.map((c) => (
                  <li key={c.title} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{c.title}</span>
                    <Badge variant={c.media ? 'media' : 'outline'} className={cn('shrink-0')}>
                      {c.media ? 'Image' : '5 clues'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Close</Button>
              </DialogClose>
              <Button>Load into host</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
