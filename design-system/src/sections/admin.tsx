import { PlusIcon } from 'lucide-react';

import { Panel, Subhead } from '@/components/guide';
import { categories, clueLong } from '@/components/jeopardy/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const games = [
  { id: 'Show #9120', aired: 'Mar 4, 2026', cats: 6, status: 'Complete', variant: 'ok' as const },
  {
    id: 'Show #9119 · Tournament of Champions quarterfinal with an exceptionally long archive title that has to wrap',
    aired: 'Mar 3, 2026',
    cats: 6,
    status: 'Missing media',
    variant: 'warn' as const,
  },
  { id: 'Show #9118', aired: 'Mar 2, 2026', cats: 6, status: 'Complete', variant: 'ok' as const },
  { id: 'Show #9117', aired: 'Feb 27, 2026', cats: 5, status: 'Not loaded', variant: 'wait' as const },
];

export function SeasonsComposition() {
  return (
    <div>
      <Subhead title="Season 43 games">The table becomes a list of labelled rows below 768px, so nothing scrolls sideways.</Subhead>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Game</TableHead>
            <TableHead>Aired</TableHead>
            <TableHead>Categories</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {games.map((g) => (
            <TableRow key={g.id}>
              <TableCell data-label="Game" className="max-w-md font-semibold">
                {g.id}
              </TableCell>
              <TableCell data-label="Aired" className="whitespace-nowrap">
                {g.aired}
              </TableCell>
              <TableCell data-label="Categories">{g.cats}</TableCell>
              <TableCell data-label="Status">
                <Badge variant={g.variant}>{g.status}</Badge>
              </TableCell>
              <TableCell className="md:text-right">
                <div className="flex flex-wrap gap-2 max-md:mt-2 md:justify-end">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="max-md:h-11 max-md:flex-1">
                        Preview
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Preview game</DialogTitle>
                        <DialogDescription>{g.id}</DialogDescription>
                      </DialogHeader>
                      <DialogBody>
                        <ul className="divide-y">
                          {categories.map((c) => (
                            <li key={c.title} className="py-2.5 font-medium [overflow-wrap:anywhere]">
                              {c.title}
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
                  <Button size="sm" className="max-md:h-11 max-md:flex-1">
                    Load
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function EditorComposition() {
  return (
    <div>
      <Subhead title="Game editor">Paper surface for dense data entry: black text on near-white, real labels, one primary save.</Subhead>
      <Panel paper className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ToggleGroup type="single" defaultValue="dj" aria-label="Round">
            <ToggleGroupItem value="j">Jeopardy!</ToggleGroupItem>
            <ToggleGroupItem value="dj">Double</ToggleGroupItem>
            <ToggleGroupItem value="fj">Final</ToggleGroupItem>
          </ToggleGroup>
          <Button variant="secondary">
            <PlusIcon /> Add category
          </Button>
        </div>
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Categories">
          {categories.map((c, i) => (
            <li key={c.title}>
              <button
                type="button"
                aria-pressed={i === 1}
                className={
                  i === 1
                    ? 'h-11 max-w-64 cursor-pointer truncate rounded-md border-2 border-secondary bg-secondary px-4 font-ui text-base font-bold uppercase tracking-[0.06em] text-white'
                    : 'h-11 max-w-64 cursor-pointer truncate rounded-md border-2 border-input px-4 font-ui text-base font-bold uppercase tracking-[0.06em] hover:bg-accent'
                }
              >
                {c.title}
              </button>
            </li>
          ))}
        </ul>
        <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ed-clue">Clue</Label>
              <Textarea id="ed-clue" defaultValue={clueLong.text} className="min-h-32" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-resp">Response</Label>
              <Input id="ed-resp" defaultValue={clueLong.answer} />
            </div>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Value</Label>
              <Select defaultValue="1000">
                <SelectTrigger aria-label="Value">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[200, 400, 600, 800, 1000].map((v) => (
                    <SelectItem key={v} value={String(v)}>
                      ${v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex min-h-11 items-center gap-3">
              <Checkbox id="ed-dd" />
              <Label htmlFor="ed-dd" className="text-base normal-case tracking-normal text-foreground">
                Daily Double
              </Label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-media">Media URL</Label>
              <Input id="ed-media" placeholder="https://" />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          <p className="text-[0.9375rem] text-muted-foreground">Unsaved changes in 1 clue.</p>
          <div className="flex gap-2">
            <Button variant="outline">Discard</Button>
            <Button>Save game</Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
