import React from 'react';
import { QrCodeIcon } from 'lucide-react';
import { RoomInvite } from '@/components/RoomInvite';

import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function PhoneLink() {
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
          <RoomInvite />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
