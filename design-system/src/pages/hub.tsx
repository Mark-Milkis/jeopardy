import * as React from 'react';
import { ExternalLinkIcon, MaximizeIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useGame } from '@/game/store';
import { PrototypeControls } from '@/proto/controls';
import { FrameCaption, PhoneFrame } from '@/proto/frames';
import { HostApp } from '@/proto/host/host';
import { PlayerApp } from '@/proto/player/player';
import { useViewer } from '@/proto/player/viewer';
import { TvScreen } from '@/proto/tv';
import { Link, useMediaQuery } from '@/router';
import { SiteHeader } from './site-header';

/* ---------- Panels ---------- */

function PanelTitle({ children, className }: React.ComponentProps<'div'>) {
  return <div className={cn('mb-3 flex h-11 items-center gap-3', className)}>{children}</div>;
}

function PanelLabel({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <span id={id} className="shrink-0 font-ui text-xl font-bold uppercase tracking-[0.06em]">
      {children}
    </span>
  );
}

function HostPanel() {
  return (
    <figure>
      <PanelTitle className="mx-auto max-w-[375px]">
        <PanelLabel>Host</PanelLabel>
        <span className="text-[0.9375rem] text-muted-foreground">on a phone</span>
      </PanelTitle>
      <PhoneFrame>
        <HostApp className="flex-1" />
      </PhoneFrame>
      <FrameCaption title="Host">Pick a clue, open the buzzers, judge. The same screen runs full size at /host.</FrameCaption>
    </figure>
  );
}

function PlayerPicker() {
  const { game: g } = useGame();
  const [viewer, setViewer] = useViewer();
  const value = g.players.some((p) => p.id === viewer) ? (viewer as string) : 'new';
  return (
    <PanelTitle className="mx-auto max-w-[375px]">
      <PanelLabel id="viewing-as">Player</PanelLabel>
      <Select value={value} onValueChange={(v) => setViewer(v === 'new' ? null : v)}>
        <SelectTrigger aria-labelledby="viewing-as" className="min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {g.players.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
          <SelectItem value="new">New player (join screen)</SelectItem>
        </SelectContent>
      </Select>
    </PanelTitle>
  );
}

function PlayerPanel() {
  return (
    <figure>
      <PlayerPicker />
      <PhoneFrame>
        <PlayerApp className="flex-1" />
      </PhoneFrame>
      <FrameCaption title="Player">Pick who you are playing as. Each window can be a different person.</FrameCaption>
    </figure>
  );
}

function BoardPanel() {
  const { game: g } = useGame();
  return (
    <figure>
      <PanelTitle className="justify-between">
        <span className="flex min-w-0 items-baseline gap-3">
          <PanelLabel>Audience board</PanelLabel>
          <span className="truncate text-[0.9375rem] text-muted-foreground">{g.settings.showScoresOnBoard ? 'Scores shown' : 'Scores hidden (default)'}</span>
        </span>
        <Button asChild variant="outline" size="sm">
          <Link to="/board" target="_blank" rel="noreferrer">
            Open full screen <ExternalLinkIcon />
          </Link>
        </Button>
      </PanelTitle>
      <TvScreen />
    </figure>
  );
}

/* ---------- Hub ---------- */

export function Hub() {
  const wide = useMediaQuery('(min-width: 1280px)');
  return (
    <div className="min-h-dvh bg-stage font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-[1760px] px-4 py-6 sm:px-8 sm:py-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
          <h1 className="font-display text-3xl uppercase leading-none tracking-[0.02em] text-white text-shadow-hard sm:text-4xl">Click-through prototype</h1>
          <p className="max-w-[78ch] text-base leading-snug text-studio-200">
            Play a game as the host and watch the audience board and a player react. Sample data in this browser, no server. Start by tapping a clue on the host.
          </p>
        </div>

        {wide ? (
          <div className="grid grid-cols-[375px_375px_minmax(0,1fr)] items-start gap-6 2xl:gap-8">
            <HostPanel />
            <PlayerPanel />
            <div className="min-w-0 space-y-6">
              <BoardPanel />
              <PrototypeControls />
            </div>
          </div>
        ) : (
          <Tabs defaultValue="host">
            <TabsList className="mb-5 w-full [&>button]:flex-1">
              <TabsTrigger value="host">Host</TabsTrigger>
              <TabsTrigger value="board">Board</TabsTrigger>
              <TabsTrigger value="player">Player</TabsTrigger>
              <TabsTrigger value="controls">Controls</TabsTrigger>
            </TabsList>
            <TabsContent value="host">
              <HostPanel />
            </TabsContent>
            <TabsContent value="board">
              <BoardPanel />
            </TabsContent>
            <TabsContent value="player">
              <PlayerPanel />
            </TabsContent>
            <TabsContent value="controls">
              <PrototypeControls />
            </TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
}

/* ---------- Full-screen routes ---------- */

export function BoardPage() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [fs, setFs] = React.useState(false);
  React.useEffect(() => {
    const f = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  return (
    <div ref={ref} className="flex h-dvh flex-col bg-grout">
      {!fs && (
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/15 bg-studio-950 px-4">
          <Link to="/" className="inline-flex h-11 items-center font-ui text-base font-bold uppercase tracking-[0.06em] text-studio-200 hover:text-white">
            ← Prototype
          </Link>
          <span className="hidden font-ui text-base font-semibold uppercase tracking-[0.06em] text-muted-foreground sm:block">Audience board</span>
          <Button variant="outline" size="sm" onClick={() => ref.current?.requestFullscreen?.()}>
            <MaximizeIcon /> Full screen
          </Button>
        </header>
      )}
      <main className="grid min-h-0 flex-1 place-items-center">
        <div className="w-full" style={{ maxWidth: `calc((100dvh - ${fs ? '0px' : '3rem'}) * 16 / 9)` }}>
          <TvScreen className="shadow-none" />
        </div>
      </main>
    </div>
  );
}

export function HostPage() {
  return (
    <div className="flex h-dvh flex-col bg-stage">
      <SiteHeader className="max-md:hidden" />
      <main className="mx-auto min-h-0 w-full max-w-[520px] flex-1 md:border-x md:border-white/15">
        <HostApp />
      </main>
    </div>
  );
}

export function PlayerPage() {
  return (
    <div className="flex h-dvh flex-col bg-stage">
      <SiteHeader className="max-md:hidden" />
      <main className="mx-auto flex min-h-0 w-full max-w-[520px] flex-1 flex-col md:border-x md:border-white/15">
        <div className="shrink-0 border-b bg-studio-950 px-3 py-2">
          <PlayerPicker />
        </div>
        <div className="min-h-0 flex-1">
          <PlayerApp />
        </div>
      </main>
    </div>
  );
}
