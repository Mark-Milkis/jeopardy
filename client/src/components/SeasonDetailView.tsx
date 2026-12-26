import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftIcon, CheckIcon, Loader2Icon, PlusIcon, TriangleAlertIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import GamePreviewModal from './GamePreviewModal';
import { useLibraryRoot } from '@/services/gameService';
import { EmptyState, ErrorState, LoadingState, Page, StatusLine } from './admin/Page';

interface Game {
  id: string;
  name: string;
  description?: string;
  note?: string;
  game_complete?: boolean;
  clues?: number;
}

/* ---------- Complete / incomplete status ---------- */

const TOTAL_CLUES = 61;
type Status = { complete: boolean; clues: number };
type Outcome = Status | 'skip' | 'busy' | 'error';

// The season page has no completeness marker, so games are checked one by one through /api/games/:id/status,
// which queues and caches the J-Archive fetches. Only rows on screen are checked, two at a time; a row that
// scrolled away before its turn is skipped and checked when it comes back.
const knownStatus = new Map<string, Status>();
const statusJobs: Array<{ id: string; wanted: () => boolean; settle: (o: Outcome) => void }> = [];
let statusRunning = 0;

function pumpStatusJobs() {
  while (statusRunning < 2 && statusJobs.length > 0) {
    const job = statusJobs.shift()!;
    if (!job.wanted()) {
      job.settle('skip');
      continue;
    }
    statusRunning++;
    fetch(`/api/games/${encodeURIComponent(job.id)}/status`)
      .then(async (r): Promise<Outcome> => {
        if (r.status === 429) return 'busy';
        if (!r.ok) return 'error';
        const d = await r.json();
        const s = { complete: !!d.game_complete, clues: Number(d.clues) || 0 };
        knownStatus.set(job.id, s);
        return s;
      })
      .catch((): Outcome => 'error')
      .then((o) => job.settle(o))
      .finally(() => {
        statusRunning--;
        pumpStatusJobs();
      });
  }
}

function useGameStatus(game: Game) {
  const [status, setStatus] = useState<Status | undefined>(() =>
    game.game_complete !== undefined ? { complete: game.game_complete, clues: game.clues ?? (game.game_complete ? TOTAL_CLUES : 0) } : knownStatus.get(game.id),
  );
  const [phase, setPhase] = useState<'idle' | 'queued' | 'error'>('idle');
  const [visible, setVisible] = useState(false);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const visibleRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!el || status) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        setVisible(entry.isIntersecting);
      },
      { rootMargin: '80px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el, status]);

  useEffect(() => {
    if (status || phase !== 'idle' || !visible) return;
    setPhase('queued');
    statusJobs.push({
      id: game.id,
      wanted: () => mountedRef.current && visibleRef.current,
      settle: (o) => {
        if (!mountedRef.current) return;
        if (o === 'skip') setPhase('idle');
        else if (o === 'busy') window.setTimeout(() => mountedRef.current && setPhase('idle'), 4000);
        else if (o === 'error') setPhase('error');
        else setStatus(o);
      },
    });
    pumpStatusJobs();
  }, [status, phase, visible, game.id]);

  const retry = useCallback(() => setPhase('idle'), []);
  return { status, failed: phase === 'error', ref: setEl, retry };
}

function GameStatus({ game }: { game: Game }) {
  const { status, failed, ref, retry } = useGameStatus(game);
  const missing = status ? Math.max(0, TOTAL_CLUES - status.clues) : 0;
  return (
    <span ref={ref} className="inline-flex min-h-7 items-center">
      {status ? (
        status.complete ? (
          <Badge variant="ok" title={`All ${TOTAL_CLUES} clues`}>
            <CheckIcon aria-hidden /> Complete
          </Badge>
        ) : (
          <Badge variant="warn" title={`${status.clues} of ${TOTAL_CLUES} clues`}>
            <TriangleAlertIcon aria-hidden /> {missing} {missing === 1 ? 'clue' : 'clues'} missing
          </Badge>
        )
      ) : failed ? (
        <span className="inline-flex flex-wrap items-center gap-x-2 text-[0.9375rem] text-muted-foreground">
          Not checked
          <Button variant="ghost" size="sm" onClick={retry}>
            Try again
          </Button>
        </span>
      ) : (
        <Badge variant="wait">
          <Loader2Icon className="animate-spin motion-reduce:animate-none" aria-hidden /> Checking…
        </Badge>
      )}
    </span>
  );
}

const SeasonDetailView: React.FC = () => {
  const root = useLibraryRoot();
  const { seasonId } = useParams<{ seasonId: string }>();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [deletingGameId, setDeletingGameId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Game | null>(null);
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const isCustomGamesSection = seasonId === '00';

  useEffect(() => {
    fetchGames();
  }, [seasonId]);

  const fetchGames = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/seasons/${seasonId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch games: ${response.statusText}`);
      }
      const data = await response.json();
      setGames(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load games');
      console.error('Error fetching games:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGame = async (game: Game) => {
    try {
      setDeletingGameId(game.id);
      const response = await fetch(`/api/games/${game.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || 'Failed to delete game');
      }

      setGames((all) => all.filter((g) => g.id !== game.id));
      setResult({ tone: 'ok', text: `Deleted “${game.name}”.` });
    } catch (err) {
      setResult({ tone: 'error', text: `Could not delete the game: ${err instanceof Error ? err.message : 'Unknown error'}` });
      console.error('Error deleting game:', err);
    } finally {
      setDeletingGameId(null);
      setToDelete(null);
    }
  };

  return (
    <Page
      title={isCustomGamesSection ? 'Custom games' : `Season ${seasonId}`}
      subtitle={isCustomGamesSection ? 'Games created with the editor.' : `Select a game to host. Complete means the archive has all ${TOTAL_CLUES} clues.`}
      actions={
        <>
          {isCustomGamesSection && (
            <Button asChild>
              <Link to={`${root}/editor`}>
                <PlusIcon /> Create new game
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to={`${root}/seasons`}>
              <ArrowLeftIcon /> Seasons
            </Link>
          </Button>
        </>
      }
    >
      {result && (
        <StatusLine tone={result.tone} className="mb-4" onDismiss={() => setResult(null)}>
          {result.text}
        </StatusLine>
      )}
      {loading && <LoadingState>Loading games…</LoadingState>}
      {error && (
        <ErrorState title="Could not load games" onRetry={fetchGames}>
          {error}
        </ErrorState>
      )}
      {!loading && !error && games.length === 0 && (
        <EmptyState
          title={isCustomGamesSection ? 'No custom games yet' : 'No games found in this season'}
          action={
            isCustomGamesSection && (
              <Button asChild size="lg">
                <Link to={`${root}/editor`}>Create your first game</Link>
              </Button>
            )
          }
        />
      )}
      {!loading && !error && games.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Game</TableHead>
              <TableHead>Comments</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="md:text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {games.map((game) => (
              <TableRow key={game.id}>
                <TableCell data-label="Game" className="max-w-sm">
                  <button type="button" onClick={() => setSelectedGameId(game.id)} className="min-h-11 cursor-pointer text-left font-ui text-lg font-bold uppercase leading-tight tracking-[0.04em] text-gold-bright underline-offset-4 hover:underline">
                    {game.name}
                  </button>
                </TableCell>
                <TableCell data-label="Comments" className="max-w-md text-muted-foreground">
                  {game.note || game.description || '—'}
                </TableCell>
                <TableCell data-label="Status">
                  <GameStatus game={game} />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2 max-md:mt-2 md:justify-end">
                    <Button variant="outline" size="sm" className="max-md:h-11 max-md:flex-1" onClick={() => setSelectedGameId(game.id)}>
                      Preview
                    </Button>
                    {isCustomGamesSection && (
                      <>
                        <Button asChild variant="outline" size="sm" className="max-md:h-11 max-md:flex-1">
                          <Link to={`${root}/editor/${game.id}`}>Edit</Link>
                        </Button>
                        <Button variant="outline-destructive" size="sm" className="max-md:h-11 max-md:flex-1" disabled={deletingGameId === game.id} onClick={() => setToDelete(game)}>
                          {deletingGameId === game.id ? 'Deleting…' : 'Delete'}
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {selectedGameId && <GamePreviewModal gameId={selectedGameId} onClose={() => setSelectedGameId(null)} />}

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this game?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <p className="text-base leading-snug [overflow-wrap:anywhere]">
              “{toDelete?.name}” will be removed from your custom games.
            </p>
          </DialogBody>
          <DialogFooter className="justify-end">
            <DialogClose asChild>
              <Button variant="outline">Keep game</Button>
            </DialogClose>
            <Button variant="destructive" loading={!!deletingGameId} onClick={() => toDelete && handleDeleteGame(toDelete)}>
              Delete game
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
};

export default SeasonDetailView;
