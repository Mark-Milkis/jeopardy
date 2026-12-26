import { Panel, Subhead } from '@/components/guide';

const foundation: [string, string][] = [
  ['React 18 to 19.', 'v2 is on React 18.2; the components use the React 19 ref-as-prop style. Upgrade react, react-dom and the type packages first and run the existing tests.'],
  ['Tailwind through Vite.', 'Remove the Tailwind CDN script. Add tailwindcss and @tailwindcss/vite to the Vite config, and copy index.css (tokens, the paper scope, state variants). Tailwind 4 changes a few defaults from the CDN build, so each screen gets a visual pass as it moves.'],
  ['shadcn dependencies.', 'radix-ui, class-variance-authority, clsx, tailwind-merge, tw-animate-css and lucide-react. Add the @ path alias to Vite and tsconfig; copy components/ui and lib/utils.'],
  ['Fonts.', 'Copy the four self-hosted WOFF2 files and licences to public/fonts. No external font requests.'],
];

const order: [string, string][] = [
  ['App shell and tokens.', 'Page background, header, links, focus rings. Every screen picks up the palette without layout changes.'],
  ['Audience board.', 'BoardView: grid, clue, Daily Double, Final and standings screens, plus the optional score strip and control bar. Highest visibility, no input to break.'],
  ['Host.', 'HostView: phone-first layout, Scores sheet, Daily Double and Final flows, and the settings menu. Add the two board settings and remove the player limit here.'],
  ['Player.', 'PlayerView: buzz pad states, wager and answer forms, result screens.'],
  ['Seasons, game list and preview.', 'Tables become labelled rows on phones; the preview modal moves to the paper dialog.'],
  ['Editor.', 'EditorView on the paper surface with real labels and one primary save.'],
  ['Developer view.', 'Last, and only for token parity.'],
];

const backend: [string, string][] = [
  ['Board settings.', 'showScoresOnBoard (default false) and showControl live in the game state so the board, host and any second window agree.'],
  ['Player limit.', 'Remove maxPlayers from the state and the host settings. The server accepts any number of joins.'],
  ['Control.', 'The prototype derives “in control” from the last correct answer (the Daily Double player keeps it). v2 does not track this today, so it is a small addition. The bar can ship later without blocking the rest.'],
  ['Final Jeopardy.', 'The reveal flow keeps the existing actions. The new UI keeps the judged player on the TV until the host taps Reveal next, which is client-side only.'],
];

function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="space-y-3">
      {items.map(([lead, body], i) => (
        <li key={lead} className="grid grid-cols-[2rem_1fr] gap-3 text-base leading-snug">
          <span className="font-display text-2xl leading-none text-gold-bright">{i + 1}</span>
          <p>
            <strong className="font-ui text-lg font-bold uppercase tracking-[0.04em]">{lead}</strong> <span className="text-studio-200">{body}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

export function AdoptionPlan() {
  return (
    <div className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
      <div className="space-y-10">
        <div>
          <Subhead title="Foundation, one change with no visible redesign" />
          <Steps items={foundation} />
        </div>
        <div>
          <Subhead title="Small state changes" />
          <Steps items={backend} />
        </div>
      </div>
      <div>
        <Subhead title="Screens, in this order" />
        <Steps items={order} />
        <Panel className="mt-8">
          <p className="text-base leading-snug text-studio-200">
            Each screen is tested with 3 and with 12 players, scores on and off, at 390px and at TV size, using the same click-through that exercises this prototype.
          </p>
        </Panel>
      </div>
    </div>
  );
}

const decisions: [string, string][] = [
  ['Palette.', 'Studio blue ramp, gold for money and the single primary action, green and red for judging, magenta for Daily Double. Paper and ink for modals and forms.'],
  ['Type.', 'Anton for the board, Bitter Bold for clues, Barlow Condensed for controls and labels, Barlow for reading. All open-licensed and self-hosted.'],
  ['Buttons.', 'Chunky keys with a hard black edge, 44px minimum, 72px for the host main control. One gold primary per screen.'],
  ['Any number of players.', 'Every list and strip is designed for 3 and for 12 with long names, with fixed rules for more. No limit in the app.'],
  ['Scores on the board.', 'Off by default. A host switch, “Show scores on board”, adds a strip that scales with the player count.'],
  ['Mobile host.', 'Pick clues from a stacked list, keep the clue and response visible, pin the main action to the bottom, and open all scores in a sheet.'],
  ['Final Jeopardy host.', 'A four-step flow (Wagers, Clue, Reveal, Finish) with one player on the TV at a time. Same actions and order as today.'],
  ['Adoption.', 'React 19 and Tailwind through Vite first, then one screen at a time. Nothing in the app changes until you approve.'],
];

export function Decisions() {
  return (
    <div className="max-w-[72ch]">
      <Steps items={decisions} />
    </div>
  );
}
