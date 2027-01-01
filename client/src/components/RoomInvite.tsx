import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { useGame, hostStorageKey } from '@/services/gameService';

async function joinBase() {
  const response = await fetch('/api/join-address');
  if (!response.ok) throw new Error('Could not look up the join address.');
  const { publicUrl, lan }: { publicUrl?: string; lan?: string } = await response.json();
  // A phone scanning the TV's QR code needs the main app, not the TV entry.
  const url = new URL(publicUrl || location.pathname.replace(/\/tv(?:\/(?:index\.html)?)?$/, '/'), location.origin);
  if (!publicUrl && /^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(url.hostname) && lan) url.hostname = lan;
  if (!/^https?:$/.test(url.protocol) || /^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(url.hostname)) {
    throw new Error('Connect to Wi-Fi or configure PUBLIC_URL to invite phones.');
  }
  return url.origin + url.pathname;
}

export function RoomInvite({ board = false, hostLink = false }: { board?: boolean; hostLink?: boolean }) {
  const { gameState: { gameId, locked } } = useGame();
  const [base, setBase] = React.useState('');
  const [error, setError] = React.useState('');
  const [showLink, setShowLink] = React.useState(false);
  React.useEffect(() => {
    joinBase().then(setBase, err => setError(err.message));
  }, []);
  const link = `${base}#/play/${gameId}`;
  if (error) return <p role="alert" className="text-center">{error}</p>;
  if (!base) return <p role="status">Looking up the join address…</p>;
  return (
    <>
      {locked ? <p className="text-center font-ui font-bold uppercase text-gold-bright">Closed to new players</p> : (
        <>
          <QRCodeSVG className={board ? 'size-[min(55vh,40vw)] max-sm:portrait:size-[min(35vh,65vw)]' : 'mx-auto max-w-full'}
            size={216} marginSize={4} value={link} title={`Join game ${gameId}`} />
          <a href={link} target="_blank" rel="noreferrer" className="block max-w-full text-center font-semibold underline underline-offset-4 [overflow-wrap:anywhere]">{link}</a>
        </>
      )}
      {hostLink && (
        <div className="w-full border-t pt-3">
          <Button variant="outline" className="w-full" aria-expanded={showLink} onClick={() => setShowLink(!showLink)}>
            {showLink ? 'Hide host link' : 'Add another host device'}
          </Button>
          {showLink && (
            <div className="mt-3 space-y-2">
              <label className="block font-semibold" htmlFor="private-host">Private host link</label>
              <Input id="private-host" readOnly onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()}
                value={`${base}#/host/${gameId}?key=${localStorage.getItem(hostStorageKey(gameId))}`} />
              <p className="text-[0.9375rem] text-warn">Copy this link only to trusted devices. Anyone with it can see answers and control the game.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
