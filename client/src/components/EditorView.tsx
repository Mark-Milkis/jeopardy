import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { CheckIcon, CircleDashedIcon, DownloadIcon, UploadIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { LoadingState, StatusLine } from './admin/Page';
import { useLibraryRoot } from '@/services/gameService';

type GameRound = 'J' | 'DJ' | 'FJ';

interface CategoryData {
  category_name: string;
  category_comments: string;
}

interface ClueData {
  id?: string;
  clue_html: string;
  clue_text: string;
  correct_response: string;
  media?: string[];
  daily_double?: boolean;
}

interface GameData {
  id: string;
  game_title: string;
  game_comments: string;
  game_complete: boolean;
  [key: string]: any; // Dynamic keys for categories/clues
}

type Status = { tone: 'ok' | 'warn' | 'error'; text: string };

const ROUND_LABEL: Record<GameRound, string> = { J: 'Jeopardy!', DJ: 'Double Jeopardy!', FJ: 'Final Jeopardy!' };
const ROUND_SHORT: Record<GameRound, string> = { J: 'Jeopardy', DJ: 'Double', FJ: 'Final' };

// Create empty game template
function createEmptyGame(): GameData {
  const game: GameData = {
    id: `custom_${Date.now()}`,
    game_title: 'New Game',
    game_comments: '',
    game_complete: false,
  };

  // Jeopardy and Double Jeopardy rounds: 6 categories × 5 clues
  (['J', 'DJ'] as const).forEach((round) => {
    for (let cat = 1; cat <= 6; cat++) {
      game[`category_${round}_${cat}`] = {
        category_name: `CATEGORY ${cat}`,
        category_comments: '',
      };
      for (let clue = 1; clue <= 5; clue++) {
        game[`clue_${round}_${cat}_${clue}`] = {
          clue_html: '',
          clue_text: '',
          correct_response: '',
        };
      }
    }
  });

  // Final Jeopardy: 1 category × 1 clue
  game[`category_FJ_1`] = {
    category_name: 'FINAL JEOPARDY',
    category_comments: '',
  };
  game[`clue_FJ_1_1`] = {
    clue_html: '',
    clue_text: '',
    correct_response: '',
  };

  return game;
}

// A clue counts as filled when it has both its text and its response
function countClues(game: GameData) {
  let total = 0;
  let filled = 0;
  ['J', 'DJ'].forEach((round) => {
    for (let cat = 1; cat <= 6; cat++) {
      for (let clue = 1; clue <= 5; clue++) {
        total++;
        const c = game[`clue_${round}_${cat}_${clue}`];
        if (c && c.clue_text && c.correct_response) filled++;
      }
    }
  });
  total++;
  const fj = game[`clue_FJ_1_1`];
  if (fj && fj.clue_text && fj.correct_response) filled++;
  return { total, filled };
}

const EditorView: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const root = useLibraryRoot();
  const fileRef = useRef<HTMLInputElement>(null);

  // Editor state
  const [gameData, setGameData] = useState<GameData>(createEmptyGame());
  const [currentRound, setCurrentRound] = useState<GameRound>('J');
  const [selectedCategory, setSelectedCategory] = useState<number>(1);
  const [selectedClue, setSelectedClue] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (id) {
      loadGame(id);
    }
  }, [id]);

  const loadGame = async (gameId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/games/${gameId}`);
      if (!response.ok) {
        throw new Error(`Failed to load game: ${response.statusText}`);
      }
      const data = await response.json();
      setGameData(data);
      setHasUnsavedChanges(false);
    } catch (err) {
      setStatus({ tone: 'error', text: `Could not load the game: ${err instanceof Error ? err.message : 'Unknown error'}` });
      console.error('Error loading game:', err);
    } finally {
      setLoading(false);
    }
  };

  const saveGame = async () => {
    // Validate game
    if (!gameData.game_title.trim()) {
      setStatus({ tone: 'error', text: 'Enter a game title before saving.' });
      return;
    }

    const { total, filled } = countClues(gameData);
    const isComplete = total === filled;

    try {
      setSaving(true);
      const saveData = {
        ...gameData,
        game_complete: isComplete,
      };

      const response = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saveData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || 'Failed to save game');
      }

      const result = await response.json();
      setGameData({ ...saveData, id: result.id });
      setHasUnsavedChanges(false);
      setStatus(isComplete ? { tone: 'ok', text: 'Game saved. Every clue is filled in.' } : { tone: 'warn', text: `Game saved, but it is incomplete: ${filled} of ${total} clues are filled in.` });

      // Update URL if this was a new game
      if (!id) {
        navigate(`${root}/editor/${result.id}`, { replace: true });
      }
    } catch (err) {
      setStatus({ tone: 'error', text: `Could not save the game: ${err instanceof Error ? err.message : 'Unknown error'}` });
      console.error('Error saving game:', err);
    } finally {
      setSaving(false);
    }
  };

  const canDelete = !!id && (id.startsWith('custom_') || id.startsWith('00'));

  const deleteGame = async () => {
    if (!id || !canDelete) return;

    try {
      setDeleting(true);
      const response = await fetch(`/api/games/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || 'Failed to delete game');
      }

      navigate(`${root}/seasons/00`);
    } catch (err) {
      setConfirmDelete(false);
      setStatus({ tone: 'error', text: `Could not delete the game: ${err instanceof Error ? err.message : 'Unknown error'}` });
      console.error('Error deleting game:', err);
    } finally {
      setDeleting(false);
    }
  };

  const exportGame = () => {
    const dataStr = JSON.stringify(gameData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jeopardy_game_${gameData.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importGame = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);

      // Validate basic structure
      if (!data.game_title || !data.id) {
        throw new Error('Invalid game file format');
      }

      setGameData(data);
      setHasUnsavedChanges(true);
      setStatus({ tone: 'ok', text: 'Game imported. Save to keep your changes.' });
    } catch (err) {
      setStatus({ tone: 'error', text: `Could not import the game: ${err instanceof Error ? err.message : 'Invalid JSON'}` });
      console.error('Error importing game:', err);
    }
  };

  const updateGameTitle = (title: string) => {
    setGameData({ ...gameData, game_title: title });
    setHasUnsavedChanges(true);
  };

  const updateGameComments = (comments: string) => {
    setGameData({ ...gameData, game_comments: comments });
    setHasUnsavedChanges(true);
  };

  const updateCategory = (round: GameRound, categoryNum: number, field: keyof CategoryData, value: string) => {
    const key = `category_${round}_${categoryNum}`;
    setGameData({
      ...gameData,
      [key]: { ...gameData[key], [field]: value },
    });
    setHasUnsavedChanges(true);
  };

  const updateClue = (round: GameRound, categoryNum: number, clueNum: number, field: keyof ClueData, value: any) => {
    const key = `clue_${round}_${categoryNum}_${clueNum}`;
    setGameData({
      ...gameData,
      [key]: { ...gameData[key], [field]: value },
    });
    setHasUnsavedChanges(true);
  };

  const getCategory = (round: GameRound, categoryNum: number): CategoryData => {
    return gameData[`category_${round}_${categoryNum}`] || { category_name: '', category_comments: '' };
  };

  const getClue = (round: GameRound, categoryNum: number, clueNum: number): ClueData => {
    return (
      gameData[`clue_${round}_${categoryNum}_${clueNum}`] || {
        clue_html: '',
        clue_text: '',
        correct_response: '',
      }
    );
  };

  const getClueValue = (round: GameRound, clueNum: number): number => {
    if (round === 'FJ') return 0;
    if (round === 'J') return clueNum * 200;
    return clueNum * 400; // DJ
  };

  const currentCategory = getCategory(currentRound, selectedCategory);
  const currentClue = getClue(currentRound, selectedCategory, selectedClue);
  const maxCategories = currentRound === 'FJ' ? 1 : 6;
  const maxClues = currentRound === 'FJ' ? 1 : 5;
  const { total, filled } = countClues(gameData);

  if (loading) {
    return (
      <div className="h-full bg-stage text-foreground">
        <LoadingState>Loading game…</LoadingState>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-stage text-foreground">
      <header className="shrink-0 border-b bg-studio-900">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-72 space-y-1.5">
              <Label htmlFor="game-title">Game title</Label>
              <Input id="game-title" value={gameData.game_title} onChange={(e) => updateGameTitle(e.target.value)} className="h-12 text-lg font-semibold" placeholder="Game title" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={saveGame} loading={saving}>
                {saving ? 'Saving…' : hasUnsavedChanges ? 'Save changes' : 'Save'}
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                <UploadIcon /> Import
              </Button>
              <Button variant="outline" onClick={exportGame}>
                <DownloadIcon /> Export
              </Button>
              {canDelete && (
                <Button variant="outline-destructive" onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              )}
              <Button asChild variant="ghost">
                <Link to={`${root}/seasons/00`}>Close</Link>
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="game-comments">Game comments (optional)</Label>
            <Input id="game-comments" value={gameData.game_comments} onChange={(e) => updateGameComments(e.target.value)} placeholder="Notes about this game" />
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Import a game file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) importGame(file);
          }}
        />
      </header>

      <main className="paper min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
          {status && (
            <StatusLine tone={status.tone} onDismiss={() => setStatus(null)}>
              {status.text}
            </StatusLine>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <ToggleGroup
              type="single"
              value={currentRound}
              onValueChange={(v) => {
                if (!v) return;
                setCurrentRound(v as GameRound);
                setSelectedCategory(1);
                setSelectedClue(1);
              }}
              aria-label="Round"
            >
              {(['J', 'DJ', 'FJ'] as GameRound[]).map((round) => (
                <ToggleGroupItem key={round} value={round} aria-label={ROUND_LABEL[round]} className="whitespace-nowrap">
                  {ROUND_SHORT[round]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="flex min-w-48 items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="mb-1 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  Clues filled · {filled} of {total}
                </p>
                <Progress value={(filled / total) * 100} aria-label={`${filled} of ${total} clues filled`} />
              </div>
              {hasUnsavedChanges && <Badge variant="warn">Unsaved</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[14rem_minmax(0,1fr)_minmax(0,22rem)]">
            <section aria-label="Categories">
              <h2 className="mb-2 font-ui text-base font-bold uppercase tracking-[0.06em] text-ink-2">Categories</h2>
              <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {Array.from({ length: maxCategories }, (_, i) => i + 1).map((catNum) => {
                  const cat = getCategory(currentRound, catNum);
                  const on = selectedCategory === catNum;
                  return (
                    <li key={catNum} className="shrink-0 lg:shrink">
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          setSelectedCategory(catNum);
                          setSelectedClue(1);
                        }}
                        className={cn(
                          'flex min-h-14 w-48 cursor-pointer flex-col items-start justify-center rounded-md border-2 px-3 py-1.5 text-left transition-colors lg:w-full',
                          on ? 'border-secondary bg-secondary text-white' : 'border-input hover:bg-accent',
                        )}
                      >
                        <span className={cn('font-ui text-[0.8125rem] font-bold uppercase tracking-[0.1em]', on ? 'text-studio-200' : 'text-muted-foreground')}>Category {catNum}</span>
                        <span className="line-clamp-2 w-full font-ui text-base font-bold uppercase leading-tight tracking-[0.04em] [overflow-wrap:anywhere]">{cat.category_name || '(empty)'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section aria-label="Category and clues" className="min-w-0 space-y-4">
              <div className="space-y-3 rounded-md border bg-card p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cat-name">Category name</Label>
                  <Input id="cat-name" value={currentCategory.category_name} onChange={(e) => updateCategory(currentRound, selectedCategory, 'category_name', e.target.value)} className="font-semibold" placeholder="CATEGORY NAME" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-comments">Category comments (optional)</Label>
                  <Input id="cat-comments" value={currentCategory.category_comments} onChange={(e) => updateCategory(currentRound, selectedCategory, 'category_comments', e.target.value)} placeholder="(Alex: Category introduction or note)" />
                </div>
              </div>

              <div>
                <h2 className="mb-2 font-ui text-base font-bold uppercase tracking-[0.06em] text-ink-2">Clues{currentRound === 'FJ' ? '' : ': select one to edit'}</h2>
                <ul className={cn('grid gap-2', currentRound === 'FJ' ? 'max-w-40 grid-cols-1' : 'grid-cols-5')}>
                  {Array.from({ length: maxClues }, (_, i) => i + 1).map((clueNum) => {
                    const clue = getClue(currentRound, selectedCategory, clueNum);
                    const value = getClueValue(currentRound, clueNum);
                    const isFilled = !!(clue.clue_text && clue.correct_response);
                    const on = selectedClue === clueNum;
                    return (
                      <li key={clueNum}>
                        <button
                          type="button"
                          aria-pressed={on}
                          aria-label={`${currentRound === 'FJ' ? 'Final Jeopardy clue' : `$${value} clue`}, ${isFilled ? 'filled' : 'empty'}${clue.daily_double ? ', Daily Double' : ''}`}
                          onClick={() => setSelectedClue(clueNum)}
                          className={cn(
                            'flex min-h-24 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 px-1 transition-colors',
                            on ? 'border-secondary bg-secondary text-white' : 'border-input bg-card hover:bg-accent',
                          )}
                        >
                          <span className="font-display text-xl leading-none">{currentRound === 'FJ' ? 'Final' : `$${value}`}</span>
                          <span className={cn('flex items-center gap-1 font-ui text-[0.8125rem] font-bold uppercase tracking-[0.06em]', on ? 'text-white' : isFilled ? 'text-ok' : 'text-ink-2')}>
                            {isFilled ? <CheckIcon className="size-3.5" aria-hidden /> : <CircleDashedIcon className="size-3.5" aria-hidden />}
                            {isFilled ? 'Filled' : 'Empty'}
                          </span>
                          {clue.daily_double && <span className="rounded-sm bg-dd px-1.5 font-ui text-[0.8125rem] font-bold leading-5 text-white">DD</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>

            <section aria-label="Clue editor" className="min-w-0 space-y-4 rounded-md border bg-card p-4">
              <div>
                <p className="font-display text-2xl leading-none">{currentRound === 'FJ' ? 'Final Jeopardy' : `$${getClueValue(currentRound, selectedClue)}`}</p>
                <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                  {ROUND_LABEL[currentRound]} · category {selectedCategory} · clue {selectedClue}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clue-text">Question / clue</Label>
                <Textarea
                  id="clue-text"
                  value={currentClue.clue_text}
                  onChange={(e) => updateClue(currentRound, selectedCategory, selectedClue, 'clue_text', e.target.value)}
                  onBlur={(e) => {
                    // Auto-sync clue_html with clue_text if html is empty
                    if (!currentClue.clue_html) {
                      updateClue(currentRound, selectedCategory, selectedClue, 'clue_html', e.target.value);
                    }
                  }}
                  className="min-h-32"
                  placeholder="Enter the clue text here…"
                />
                <p className="text-[0.9375rem] text-muted-foreground">Characters: {currentClue.clue_text?.length || 0}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clue-response">Response (correct answer)</Label>
                <Input id="clue-response" value={currentClue.correct_response} onChange={(e) => updateClue(currentRound, selectedCategory, selectedClue, 'correct_response', e.target.value)} placeholder="What is…?" />
              </div>
              {currentRound !== 'FJ' && (
                <div className="flex min-h-11 items-center gap-3">
                  <Checkbox id="clue-dd" checked={!!currentClue.daily_double} onCheckedChange={(v) => updateClue(currentRound, selectedCategory, selectedClue, 'daily_double', v === true)} />
                  <Label htmlFor="clue-dd" className="text-base normal-case tracking-normal text-foreground">
                    Daily Double
                  </Label>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="clue-html">HTML version (optional)</Label>
                <Textarea id="clue-html" value={currentClue.clue_html} onChange={(e) => updateClue(currentRound, selectedCategory, selectedClue, 'clue_html', e.target.value)} className="min-h-24 font-mono text-sm" placeholder="HTML version with links, formatting, etc." />
                <p className="text-[0.9375rem] text-muted-foreground">For advanced formatting or media links.</p>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this game?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <p className="text-base leading-snug [overflow-wrap:anywhere]">“{gameData.game_title}” will be removed from your custom games.</p>
          </DialogBody>
          <DialogFooter className="justify-end">
            <DialogClose asChild>
              <Button variant="outline">Keep game</Button>
            </DialogClose>
            <Button variant="destructive" loading={deleting} onClick={deleteGame}>
              Delete game
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EditorView;
