import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, StarIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, ErrorState, LoadingState, Page } from './admin/Page';
import { useLibraryRoot } from '@/services/gameService';

interface Season {
  id: string;
  name: string;
  description: string;
  note: string;
}

const SeasonsView: React.FC = () => {
  const root = useLibraryRoot();
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSeasons();
  }, []);

  const fetchSeasons = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/seasons');
      if (!response.ok) {
        throw new Error(`Failed to fetch seasons: ${response.statusText}`);
      }
      const data = await response.json();
      setSeasons(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load seasons');
      console.error('Error fetching seasons:', err);
    } finally {
      setLoading(false);
    }
  };

  const isCustomGamesSection = (season: Season) => season.id === '00';

  return (
    <Page
      title="Game library"
      subtitle="Browse all seasons and select a game to host."
      actions={
        <Button asChild variant="outline">
          <Link to={root || '/'}>
            <ArrowLeftIcon /> {root ? 'Back to host' : 'Home'}
          </Link>
        </Button>
      }
    >
      {loading && <LoadingState>Loading seasons…</LoadingState>}
      {error && (
        <ErrorState title="Could not load seasons" onRetry={fetchSeasons}>
          {error}
        </ErrorState>
      )}
      {!loading && !error && seasons.length === 0 && <EmptyState title="No seasons found" />}
      {!loading && !error && seasons.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Season</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {seasons.map((season) => (
              <TableRow key={season.id} className={isCustomGamesSection(season) ? 'bg-secondary/25' : undefined}>
                <TableCell data-label="Season" className="font-semibold">
                  <Link to={`${root}/seasons/${season.id}`} className="inline-flex min-h-11 items-center gap-2 font-ui text-lg font-bold uppercase tracking-[0.04em] text-gold-bright underline-offset-4 hover:underline">
                    {isCustomGamesSection(season) && <StarIcon className="size-5 fill-gold-bright" aria-label="Your custom games" />}
                    {season.name}
                  </Link>
                </TableCell>
                <TableCell data-label="Description">{season.description}</TableCell>
                <TableCell data-label="Note" className="text-muted-foreground">
                  {season.note}
                  {isCustomGamesSection(season) && !season.note && <Badge variant="default">Custom</Badge>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Page>
  );
};

export default SeasonsView;
