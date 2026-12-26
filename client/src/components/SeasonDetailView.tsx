import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftIcon, CheckIcon, PlusIcon, TriangleAlertIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import GamePreviewModal from './GamePreviewModal';
import { EmptyState, ErrorState, LoadingState, Page, StatusLine } from './admin/Page';

interface Game {
  id: string;
  name: string;
  description?: string;
  note?: string;
  game_complete?: boolean;
}

const SeasonDetailView: React.FC = () => {
  const { seasonId } = useParams<{ seasonId: string }>();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [deletingGameId, setDeletingGameId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Game | null>(null);
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const isCustomGamesSection = seasonId === '00';
  const hasStatus = games.some((g) => g.game_complete !== undefined);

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
      subtitle={isCustomGamesSection ? 'Games created with the editor.' : 'Select a game to host.'}
      actions={
        <>
          {isCustomGamesSection && (
            <Button asChild>
              <Link to="/editor">
                <PlusIcon /> Create new game
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/seasons">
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
                <Link to="/editor">Create your first game</Link>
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
              {hasStatus && <TableHead>Status</TableHead>}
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
                {hasStatus && (
                  <TableCell data-label="Status" className="empty:max-md:hidden">
                    {game.game_complete !== undefined && (
                      <Badge variant={game.game_complete ? 'ok' : 'warn'}>
                        {game.game_complete ? <CheckIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
                        {game.game_complete ? 'Complete' : 'Incomplete'}
                      </Badge>
                    )}
                  </TableCell>
                )}
                <TableCell>
                  <div className="flex flex-wrap gap-2 max-md:mt-2 md:justify-end">
                    <Button variant="outline" size="sm" className="max-md:h-11 max-md:flex-1" onClick={() => setSelectedGameId(game.id)}>
                      Preview
                    </Button>
                    {isCustomGamesSection && (
                      <>
                        <Button asChild variant="outline" size="sm" className="max-md:h-11 max-md:flex-1">
                          <Link to={`/editor/${game.id}`}>Edit</Link>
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
