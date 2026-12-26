import * as React from 'react';

import { Panel, Subhead } from '@/components/guide';
import { BuzzerTile, WagerTile, type BuzzerState } from '@/components/jeopardy/player';
import type { Game } from '@/game/engine';
import * as S from '@/game/presets';
import { SeededGame } from '@/game/store';
import { FrameCaption, PhoneFrame } from '@/proto/frames';
import { HostApp } from '@/proto/host/host';
import { PlayerApp } from '@/proto/player/player';
import { TvScreen } from '@/proto/tv';

/** Seeds. Each is a real game state built by the same rules the prototype runs on. */
const three = () => S.midGame(3);
const twelve = () => S.midGame(12, true);
const threeScores = () => S.midGame(3, false, { showScoresOnBoard: true });
const twelveScores = () => S.midGame(12, true, { showScoresOnBoard: true });

function TvFig({ seed, title, children }: { seed: () => Game; title: string; children: React.ReactNode }) {
  return (
    <figure className="min-w-0">
      <SeededGame seed={seed}>
        <TvScreen />
      </SeededGame>
      <figcaption className="mt-3">
        <p className="font-ui text-lg font-bold uppercase tracking-[0.06em]">{title}</p>
        <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted-foreground">{children}</p>
      </figcaption>
    </figure>
  );
}

function PhoneFig({ seed, title, children, sheet }: { seed: () => Game; title: string; children: React.ReactNode; sheet?: 'scores' | 'menu' }) {
  return (
    <figure className="w-full min-w-0">
      <SeededGame seed={seed}>
        <PhoneFrame className="h-[760px]">
          <HostApp className="flex-1" initialSheet={sheet} />
        </PhoneFrame>
      </SeededGame>
      <FrameCaption title={title}>{children}</FrameCaption>
    </figure>
  );
}

const phoneGrid = 'grid justify-items-center gap-x-6 gap-y-12 lg:grid-cols-3';

/* ---------- Audience TV ---------- */

export function BoardComposition() {
  return (
    <TvFig seed={three} title="Audience board">
      Six categories by five values, black grout, gold dollar values with a hard shadow. Played cells go blank. Scores are not shown by default; an optional thin bar names the player in control.
    </TvFig>
  );
}

export function AudienceScreens() {
  return (
    <div className="grid gap-x-6 gap-y-9 md:grid-cols-2 xl:grid-cols-3">
      <TvFig seed={() => S.picked(three())} title="Clue">
        Short clue: largest type, centred, black drop shadow.
      </TvFig>
      <TvFig seed={() => S.picked(three(), 'J4-3')} title="Clue with media">
        Clue type steps down in three sizes by length; media sits under the text.
      </TvFig>
      <TvFig seed={() => S.judging(three())} title="Answering">
        The first buzzer is named on a gold bar under the clue. Nothing else on screen changes.
      </TvFig>
      <TvFig seed={() => S.ddWager(three())} title="Daily Double">
        Sunburst turns slowly, the headline pulses. Both stop under reduced motion.
      </TvFig>
      <TvFig seed={() => S.finalWagers(three())} title="Final category">
        Announced before wagers, so the TV and the host start from the same screen.
      </TvFig>
      <TvFig seed={() => S.finalVerdict(three(), true)} title="Final reveal and verdict">
        One player at a time: name, response, wager, then the verdict and new total in words as well as colour.
      </TvFig>
      <TvFig seed={() => S.roundEnd(three())} title="Round break">
        With scores off the break names the next round and nothing else.
      </TvFig>
      <TvFig seed={() => S.gameOver(three())} title="Game over">
        Final standings always show. The winner is flagged with a label, not colour alone.
      </TvFig>
    </div>
  );
}

/* ---------- Player devices ---------- */

const buzzerStates: { state: BuzzerState; title: string }[] = [
  { state: 'waiting', title: 'Closed' },
  { state: 'armed', title: 'Armed' },
  { state: 'sent', title: 'Buzz sent' },
  { state: 'winner', title: 'First in' },
  { state: 'slow', title: 'Too slow' },
  { state: 'locked', title: 'Early penalty' },
];

export function PlayerComposition() {
  return (
    <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {buzzerStates.map((b) => (
        <figure key={b.state}>
          <BuzzerTile state={b.state} />
          <figcaption className="mt-2 font-ui text-lg font-bold uppercase tracking-[0.06em]">{b.title}</figcaption>
        </figure>
      ))}
      <figure>
        <WagerTile />
        <figcaption className="mt-2 font-ui text-lg font-bold uppercase tracking-[0.06em]">Final wager</figcaption>
      </figure>
    </div>
  );
}

/* ---------- Host, typical ---------- */

export function HostComposition() {
  return (
    <div className="space-y-14">
      <div className={phoneGrid}>
        <PhoneFig seed={three} title="Pick a clue">
          A stacked list replaces the six-column grid: category names stay readable, every value is a 48px target, Daily Doubles are marked for the host only, and the last result shows at the top.
        </PhoneFig>
        <PhoneFig seed={() => S.picked(three())} title="Read the clue">
          The clue and response stay in view. One 72px primary action opens the buzzers; destructive options are quieter.
        </PhoneFig>
        <PhoneFig seed={() => S.judging(three())} title="Judge">
          Who buzzed first is the headline. Correct and Incorrect are side by side with the value stated underneath, pinned above the thumb.
        </PhoneFig>
      </div>
      <div>
        <Subhead title="Daily Double">Three short steps, one decision each. The wager checks its own limits.</Subhead>
        <div className={phoneGrid}>
          <PhoneFig seed={() => S.ddSelect(three())} title="1. Who found it">
            The player in control is selected; the host confirms with one tap or picks someone else.
          </PhoneFig>
          <PhoneFig seed={() => S.ddWager(three())} title="2. Wager">
            Min, Half and All in presets. The limit is stated before the field, and the error says what is wrong.
          </PhoneFig>
          <PhoneFig seed={() => S.ddClue(three())} title="3. Judge">
            The clue shows with the wager, and the result is worded plainly.
          </PhoneFig>
        </div>
      </div>
    </div>
  );
}

/* ---------- Final Jeopardy ---------- */

export function FinalComposition() {
  return (
    <div className="space-y-14">
      <div className={phoneGrid}>
        <PhoneFig seed={() => S.finalWagers(three(), 2)} title="Step 1: Wagers">
          A live count, one row per player, and one action. If a wager is missing the button says so.
        </PhoneFig>
        <PhoneFig seed={() => S.finalClue(three(), 2)} title="Step 2: Clue">
          The clue is on the TV; players type answers. Status per player replaces the tiny W, A and check badges.
        </PhoneFig>
        <PhoneFig seed={() => S.finalReveal(three(), 1)} title="Step 3: Reveal and judge">
          One player is on the TV. The host judges that answer, then reveals the next. Lowest score goes first.
        </PhoneFig>
      </div>
      <div>
        <Subhead title="Same flow with 12 players">The reveal is always one player at a time, plus a compact queue, so it does not grow with the player count.</Subhead>
        <div className={phoneGrid}>
          <PhoneFig seed={() => S.finalWagers(twelve(), 4)} title="Wagers">
            Waiting players are listed first. Players at or below $0 play for $0 and are already locked.
          </PhoneFig>
          <PhoneFig seed={() => S.finalReveal(twelve(), 3)} title="Reveal and judge">
            The queue is the order on the TV; tap a row to jump the order.
          </PhoneFig>
          <PhoneFig seed={() => S.gameOver(twelve())} title="Step 4: Finish">
            A winner card, then the full ranked list. Start new game keeps the same players.
          </PhoneFig>
        </div>
      </div>
    </div>
  );
}

/* ---------- Any number of players ---------- */

const rules: [string, string][] = [
  ['Host score strip', 'Up to 4 players: one chip each. More: one summary bar (who answers, who has control) and a Scores button. The Scores sheet lists everyone, adds search past 6, and has join order or score order.'],
  ['Audience score strip', 'Off by default. When on: 1 row up to 6 players, then 2 to 4 rows of up to 8. Names wrap to two lines, scores stay large. Past 32 players the last tile reads “+n more”.'],
  ['Standings', 'Up to 5 players as cards. More as a ranked list in 2 columns, 3 above 16. Rows size from their own container.'],
  ['Daily Double and Final lists', 'Scrolling lists with search past 6. Waiting players sort first. Judging is always one player at a time with a short queue.'],
  ['Player device', 'Shows only your name, score and rank among N, so it does not change with the player count.'],
];

export function ManyPlayers() {
  return (
    <div className="space-y-14">
      <div>
        <Subhead title="Audience board: no scores by default">The board stays calm. The host can turn scores on; the strip then fits any number of players.</Subhead>
        <div className="grid gap-x-6 gap-y-9 md:grid-cols-2">
          <TvFig seed={three} title="Default: scores off">
            Only the optional “In control” bar. Nothing identifies who is ahead.
          </TvFig>
          <TvFig seed={threeScores} title="Scores on, 3 players">
            One row of stacked name-over-score tiles. The player in control has a gold edge.
          </TvFig>
          <TvFig seed={twelveScores} title="Scores on, 12 players with long names">
            Two rows of tiles; names wrap to two lines. The board keeps about two thirds of the screen.
          </TvFig>
          <TvFig seed={() => S.judging(twelveScores())} title="During a clue, 12 players">
            The answering player’s tile turns gold; players who already missed are dimmed.
          </TvFig>
          <TvFig seed={() => S.roundEnd(twelveScores())} title="Round standings, 12 players">
            A ranked two-column list; the leader is flagged with a label.
          </TvFig>
          <TvFig seed={() => S.gameOver(twelve())} title="Game over, 12 players">
            Always shown, whatever the setting.
          </TvFig>
        </div>
      </div>

      <div>
        <Subhead title="Host with 12 players and long names">The same screens as the typical game. Only the score strip changes shape.</Subhead>
        <div className={phoneGrid}>
          <PhoneFig seed={twelve} title="Pick a clue">
            A summary bar replaces the chips: the player in control and a Scores button.
          </PhoneFig>
          <PhoneFig seed={twelve} title="All scores" sheet="scores">
            Search, join or score order, and a 44px control to correct any score by $100. Names wrap instead of truncating.
          </PhoneFig>
          <PhoneFig seed={() => S.judging(twelve())} title="Judge">
            The long name wraps in the headline. Other buzzers are summarised, never listed in full.
          </PhoneFig>
        </div>
      </div>

      <div>
        <Subhead title="Settings and player view">Two switches decide what the TV shows. Neither changes the rules of the game.</Subhead>
        <div className="grid items-start gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,375px)_minmax(0,375px)_minmax(0,1fr)]">
          <PhoneFig seed={three} title="Game menu" sheet="menu">
            “Show scores on board” is off by default. “Show who’s in control” is on. The old player limit is gone.
          </PhoneFig>
          <figure className="w-full min-w-0">
            <SeededGame seed={() => S.gameOver(twelve())}>
              <PhoneFrame className="h-[760px]">
                <PlayerApp viewerId="p7" className="flex-1" />
              </PhoneFrame>
            </SeededGame>
            <FrameCaption title="Player, game over">Your rank among N, and the top five with you inserted if you are outside them.</FrameCaption>
          </figure>
          <Panel className="min-w-0">
            <h3 className="font-ui text-2xl font-bold uppercase leading-none tracking-[0.06em]">Scaling rules</h3>
            <dl className="mt-4 space-y-4">
              {rules.map(([term, body]) => (
                <div key={term}>
                  <dt className="font-ui text-lg font-bold uppercase tracking-[0.06em] text-gold-bright">{term}</dt>
                  <dd className="mt-0.5 text-base leading-snug text-studio-200">{body}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
