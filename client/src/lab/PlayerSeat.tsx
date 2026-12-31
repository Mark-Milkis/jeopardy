import React from 'react';
import { Settings2Icon, XIcon } from 'lucide-react';

import PlayerView from '@/components/PlayerView';
import { BoostControls } from '@/components/jeopardy/boosts';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { GameProvider, useGame } from '@/services/gameService';
import { BuzzerStatus, GamePhase, type Boosts } from '@/types';
import { ddMax, ddStep, finalStep, hasAnswer, hasWager, maxFinalWager, playerById } from '@/utils/game';

export type Seat = {
  key: string;
  name: string;
  bot: boolean;
  reaction: number;
  delay: number;
  wager: number;
  accuracy: number;
};

type SeatProps = {
  seat: Seat;
  finalResponse?: string; // Supplied by the lab's host monitor, not the player socket.
  update: (changes: Partial<Seat>) => void;
  updateBoosts: (id: string, changes: Boosts) => void;
  remove: (id: string | null) => void;
};

export function PlayerSeat({ roomId, ...props }: SeatProps & { roomId: string }) {
  const pending = React.useRef<number | undefined>(undefined);
  const cancel = React.useCallback(() => {
    window.clearTimeout(pending.current);
    pending.current = undefined;
  }, []);
  // Delay only the outbound buzz, after GameProvider samples its synchronized clock.
  const scheduleBuzz = React.useCallback((send: () => void) => {
    if (pending.current !== undefined) return;
    if (!props.seat.delay) return send();
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      send();
    }, props.seat.delay);
  }, [props.seat.delay]);

  return (
    <GameProvider roomId={roomId} seat={props.seat.key} scheduleBuzz={scheduleBuzz}>
      <Screen {...props} cancel={cancel} />
    </GameProvider>
  );
}

function Screen({ seat, finalResponse, update, updateBoosts, remove, cancel }: SeatProps & { cancel: () => void }) {
  const { gameState: game, currentPlayerId, joinGame, isConnected, notice } = useGame();
  const player = playerById(game, currentPlayerId);
  const joined = React.useRef(false);
  const name = player?.name || seat.name || 'Empty seat';
  const uid = React.useId();

  React.useEffect(() => {
    if (!isConnected || notice) return;
    if (player) {
      joined.current = true;
      if (name !== seat.name) update({ name });
    } else if (seat.name && !currentPlayerId && !joined.current) {
      // Auto-join once. Loading keeps this seat; a host removal must not put it back.
      joined.current = true;
      joinGame(seat.name);
    }
  }, [currentPlayerId, isConnected, joinGame, name, notice, player, seat.name, update]);

  React.useEffect(() => cancel, [cancel, currentPlayerId, isConnected, game.activeClueId, game.buzzersOpen]);

  return (
    <article aria-label={`Player: ${name}`} className={cn(
      'flex min-w-0 flex-col overflow-hidden rounded-xl border bg-studio-900 shadow-sheet',
      // A phones-only seat carries the whole board, so it is always the tall size
      game.phonesOnly ? 'h-[40rem]' :
      !player || game.round === 'FINAL_JEOPARDY' || game.phase === GamePhase.GAME_OVER || game.phase === GamePhase.DAILY_DOUBLE ? 'h-[36rem]' : 'h-96',
    )}>
      <div className="min-h-0 flex-1">
        <PlayerView />
        {seat.bot && player && isConnected && <Bot seat={seat} finalResponse={finalResponse} />}
      </div>
      <footer className="flex items-center gap-1 border-t px-2 py-1">
        <Label htmlFor={uid} className="flex min-h-11 cursor-pointer items-center gap-2">
          <Switch id={uid} checked={seat.bot} onCheckedChange={bot => update({ bot })} /> Bot
        </Label>
        <div className="flex-1" />
        <Settings seat={seat} update={update} updateBoosts={updateBoosts} />
        <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} title="Remove player" onClick={() => remove(currentPlayerId)}>
          <XIcon />
        </Button>
      </footer>
    </article>
  );
}

function Bot({ seat, finalResponse }: Pick<SeatProps, 'seat' | 'finalResponse'>) {
  const { gameState: game, currentPlayerId, buzz, pickClue, submitDailyDoubleWager, submitWager, submitFinalAnswer } = useGame();
  const player = playerById(game, currentPlayerId);
  const step = finalStep(game);
  const canBuzz = game.phase === GamePhase.CLUE && game.round !== 'FINAL_JEOPARDY' && game.buzzersOpen &&
    player?.buzzerStatus === BuzzerStatus.ARMED;
  const dailyWager = player && game.phase === GamePhase.DAILY_DOUBLE && game.dailyDoublePlayerId === player.id &&
    ddStep(game) === 'wager' && game.dailyDoubleSubmittedWager == null
    ? Math.max(5, Math.floor(ddMax(game, player) * seat.wager / 100)) : null;
  const wager = player && step === 'wagers' && !hasWager(player) ? Math.floor(maxFinalWager(player) * seat.wager / 100) : null;
  const answer = player && step === 'clue' && !hasAnswer(player) ? finalResponse : null;
  // In a phones-only room with player picks, the bot in control picks when its round starts and once each response card is gone, like a player would.
  const open = game.categories.flatMap(c => c.clues).filter(c => !c.isCompleted);
  const played = game.categories.flatMap(c => c.clues).length - open.length;
  const pick = player && game.phonesOnly && game.playerPicks && game.phase === GamePhase.BOARD && game.round !== 'FINAL_JEOPARDY' &&
    !game.lastReveal && game.controlPlayerId === player.id && open.length ? open[(played * 7 + 3) % open.length].id : null;

  React.useEffect(() => {
    if (!currentPlayerId || (!canBuzz && dailyWager === null && wager === null && !answer && !pick)) return;
    const timer = window.setTimeout(() => {
      if (canBuzz) buzz(currentPlayerId);
      else if (dailyWager !== null) submitDailyDoubleWager(currentPlayerId, dailyWager);
      else if (wager !== null) submitWager(currentPlayerId, wager);
      else if (answer) submitFinalAnswer(currentPlayerId, Math.random() * 100 < seat.accuracy ? answer : 'Pass');
      else if (pick) pickClue(pick);
    }, seat.reaction);
    return () => window.clearTimeout(timer);
  }, [currentPlayerId, game.activeClueId, canBuzz, dailyWager, wager, answer, pick, seat.accuracy, seat.reaction, buzz, pickClue, submitDailyDoubleWager, submitWager, submitFinalAnswer]);

  return null;
}

function Settings({ seat, update, updateBoosts }: Pick<SeatProps, 'seat' | 'update' | 'updateBoosts'>) {
  const { gameState, currentPlayerId } = useGame();
  const player = playerById(gameState, currentPlayerId);
  const [open, setOpen] = React.useState(false);
  const fields = [
    ['reaction', 'Bot reaction (ms)', 5000],
    ['delay', 'Buzz upload delay (ms)', 1000],
    ['wager', 'Daily Double and Final wager (% of maximum)', 100],
    ['accuracy', 'Final accuracy (%)', 100],
  ] as const;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="min-w-0 shrink px-1" aria-label={`Settings for ${seat.name}`} title={seat.bot ? 'Reaction + upload delay' : 'Buzz upload delay'}>
          <span className="truncate">{seat.bot ? `${seat.reaction} + ${seat.delay} ms` : `${seat.delay} ms delay`}</span> <Settings2Icon />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{seat.name}</DialogTitle>
          <DialogDescription>Upload delay applies to every buzz. Bots wait for their reaction time before buzzing, wagering or answering Final. Daily Double wagers start at $5.</DialogDescription>
        </DialogHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={e => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          update({
            reaction: Number(data.get('reaction')),
            delay: Number(data.get('delay')),
            wager: Number(data.get('wager')),
            accuracy: Number(data.get('accuracy')),
          });
          setOpen(false);
        }}>
          <DialogBody>
            {player && (
              <div className="space-y-2 border-b pb-3">
                <h3 className="font-bold">Boosts apply immediately</h3>
                <BoostControls player={player} roomLockoutMs={gameState.earlyBuzzPenaltyDuration} update={updateBoosts} />
              </div>
            )}
            {fields.map(([key, label, max]) => (
              <div className="space-y-1.5" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <Input id={key} name={key} type="number" required min={0} max={max} defaultValue={seat[key]} />
              </div>
            ))}
          </DialogBody>
          <DialogFooter className="justify-end"><Button type="submit">Save settings</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
