import React from 'react';
import { QrCodeIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function networkOrigin(value: string) {
  if (!URL.canParse(value)) return null;
  const { protocol, hostname, origin } = new URL(value);
  if (!['http:', 'https:'].includes(protocol) || /^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(hostname)) return null;
  return origin;
}

export function PhoneLink({ roomId }: { roomId: string }) {
  const [address, setAddress] = React.useState(networkOrigin(location.origin) ?? '');
  const origin = networkOrigin(address);
  const link = `${origin}/?lab=${roomId}#/play`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="ml-auto px-3" aria-label="Join by phone"><QrCodeIcon /><span className="max-sm:hidden">Join by phone</span></Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Join by phone</DialogTitle>
          <DialogDescription>Connect to the same trusted Wi-Fi as this computer. Scan the code to join this rehearsal as another player.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="space-y-2">
            <Label htmlFor="network">Vite network URL</Label>
            <Input id="network" type="url" value={address} placeholder={`http://192.168.1.10:${location.port}`} onChange={e => setAddress(e.target.value.trim())} />
            {!origin && <p role="status">Paste the Network URL printed by Vite. A phone can’t reach this computer using localhost.</p>}
          </div>
          {origin && (
            <>
              <QRCodeSVG className="max-w-full self-center" size={220} marginSize={4} value={link} title="Player link for this rehearsal" />
              <a className="text-center font-semibold underline [overflow-wrap:anywhere]" href={link} target="_blank" rel="noreferrer">{link}</a>
            </>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
