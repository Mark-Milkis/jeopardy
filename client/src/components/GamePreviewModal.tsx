import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckIcon, TriangleAlertIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useGame, useLibraryRoot } from '../services/gameService';
import { ErrorState, LoadingState, StatusLine } from './admin/Page';
import { RoomModeChoice } from './RoomMode';

interface GamePreviewModalProps {
  gameId: string;
  onClose: () => void;
}

interface GameData {
  id: string;
  game_title: string;
  game_comments?: string;
  game_complete?: boolean;
  [key: string]: any; // For category_* and clue_* keys
}

type Cat = { name: string; comments?: string; clueCount: number };

const GamePreviewModal: React.FC<GamePreviewModalProps> = ({ gameId, onClose }) => {
  const navigate = useNavigate();
  const { loadGameFromApi } = useGame();
  const root = useLibraryRoot();
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phonesOnly, setPhonesOnly] = useState(false);

  useEffect(() => {
    fetchGameData();
  }, [gameId]);

  const fetchGameData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/games/${gameId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch game: ${response.statusText}`);
      }
      const data = await response.json();
      setGameData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load game');
      console.error('Error fetching game:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadGame = async () => {
    if (!gameData) return;

    try {
      setIsLoading(true);
      setLoadError(null);
      const code = await loadGameFromApi(gameId, { phonesOnly });
      navigate(root || `/host/${code}`);
      onClose();
    } catch (err) {
      setLoadError(`Could not load the game: ${err instanceof Error ? err.message : 'Unknown error'}`);
      console.error('Error loading game:', err);
      setIsLoading(false);
    }
  };

  const extractCategories = (data: GameData, round: 'J' | 'DJ' | 'FJ') => {
    const categories: Cat[] = [];
    const categoryKeys = Object.keys(data).filter((key) => key.startsWith(`category_${round}_`));

    categoryKeys.forEach((key) => {
      const catData = data[key];
      if (catData && typeof catData === 'object') {
        categories.push({
          name: catData.category_name || 'Unknown Category',
          comments: catData.category_comments,
          clueCount: catData.clue_count || 0,
        });
      }
    });

    return categories;
  };

  const rounds: Array<{ key: 'J' | 'DJ' | 'FJ'; title: string; empty: string }> = [
    { key: 'J', title: 'Jeopardy! round', empty: 'No categories found' },
    { key: 'DJ', title: 'Double Jeopardy! round', empty: 'No categories found' },
    { key: 'FJ', title: 'Final Jeopardy!', empty: 'No Final Jeopardy category found' },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{gameData?.game_title ?? (error ? 'Game preview' : 'Loading game')}</DialogTitle>
          <DialogDescription>{gameData?.game_comments || 'Review the categories, then load the game into the host.'}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {loading && <LoadingState>Loading game preview…</LoadingState>}
          {error && (
            <ErrorState title="Could not load the game" onRetry={fetchGameData}>
              {error}
            </ErrorState>
          )}
          {gameData && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={gameData.game_complete ? 'ok' : 'warn'}>
                  {gameData.game_complete ? <CheckIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
                  {gameData.game_complete ? 'All clues complete' : 'Some clues missing'}
                </Badge>
                <span className="text-[0.9375rem] text-muted-foreground [overflow-wrap:anywhere]">Game ID: {gameData.id}</span>
              </div>
              {rounds.map(({ key, title, empty }) => {
                const cats = extractCategories(gameData, key);
                return (
                  <section key={key} aria-label={title}>
                    <h3 className="mb-3 border-b-2 border-primary pb-1.5 font-display text-xl uppercase leading-none tracking-wide">{title}</h3>
                    {cats.length > 0 ? (
                      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {cats.map((cat, i) => (
                          <li key={i} className="rounded-md border bg-card p-3">
                            <p className="font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{cat.name}</p>
                            {key !== 'FJ' && (
                              <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                                {cat.clueCount} clue{cat.clueCount !== 1 ? 's' : ''}
                              </p>
                            )}
                            {cat.comments && <p className="mt-1 text-[0.9375rem] italic leading-snug text-muted-foreground [overflow-wrap:anywhere]">{cat.comments}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-base italic text-muted-foreground">{empty}</p>
                    )}
                  </section>
                );
              })}
            </>
          )}
        </DialogBody>
        <DialogFooter className="justify-between">
          <div className="w-full space-y-2">
            {loadError && <StatusLine tone="error">{loadError}</StatusLine>}
            {gameData && !root && <RoomModeChoice phonesOnly={phonesOnly} onChange={setPhonesOnly} />}
            {gameData && <p className="text-[0.9375rem] leading-snug text-muted-foreground">Loading starts this game on the host. Players who have joined stay in, with scores reset to $0.</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <DialogClose asChild>
                <Button variant="outline" className="max-sm:w-full">
                  Cancel
                </Button>
              </DialogClose>
              <Button size="lg" className="max-sm:w-full" disabled={!gameData} loading={isLoading} onClick={handleLoadGame}>
                {isLoading ? 'Loading game…' : 'Load game & start hosting'}
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default GamePreviewModal;
