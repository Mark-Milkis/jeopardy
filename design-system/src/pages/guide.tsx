import { Section, Subhead } from '@/components/guide';
import { Button } from '@/components/ui/button';
import { ButtonMatrix, ButtonSizes, BadgesRow, FormSpecimen, Surfaces } from '@/sections/components';
import { ContrastTable, Palette, ShapeDepthMotion, TypeRoles } from '@/sections/foundations';
import { EditorComposition, SeasonsComposition } from '@/sections/admin';
import { AdoptionPlan, Decisions } from '@/sections/decisions';
import { AudienceScreens, BoardComposition, FinalComposition, HostComposition, ManyPlayers, PlayerComposition } from '@/sections/screens';
import { Link } from '@/router';
import { SiteHeader } from './site-header';

const nav = [
  ['foundations', 'Foundations'],
  ['components', 'Components'],
  ['screens', 'Screens'],
  ['players', 'Any number of players'],
  ['host', 'Host'],
  ['final', 'Final'],
  ['adopt', 'Adoption'],
  ['decide', 'Approve'],
] as const;

export function StyleGuide() {
  return (
    <div className="min-h-dvh bg-stage font-sans text-foreground">
      <SiteHeader sections={nav} />

      <main id="top">
        <section className="mx-auto grid max-w-[1320px] items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-12 lg:py-14">
          <div>
            <h1 className="font-display text-5xl uppercase leading-[0.98] tracking-[0.02em] text-white text-shadow-hard sm:text-6xl">
              Design system
              <span className="mt-2 block text-gold-bright">for the practice game</span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-studio-200">
              Palette, type, buttons, forms and the screens for the board, host, player and editor. Built on shadcn/ui and Tailwind v4, restyled to a broadcast-set look.
            </p>
            <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-muted-foreground">
              Every screen below is the real component running on sample data. Built for any number of players, with scores off the board by default.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/">Play the prototype</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#decide">What to approve</a>
              </Button>
            </div>
          </div>
          <BoardComposition />
        </section>

        <Section id="foundations" title="Foundations" intro="Colour, type, shape and motion. Every value below is a token in one stylesheet; components only use tokens.">
          <Palette />
          <ContrastTable />
          <TypeRoles />
          <ShapeDepthMotion />
        </Section>

        <Section id="components" title="Components" intro="shadcn/ui components, restyled in place. Radix underneath for keyboard and screen-reader behaviour.">
          <ButtonMatrix />
          <ButtonSizes />
          <div>
            <Subhead title="Fields and controls">The same controls on both surfaces; paper swaps the colour tokens only.</Subhead>
            <div className="grid gap-6 xl:grid-cols-2">
              <FormSpecimen />
              <FormSpecimen paper />
            </div>
          </div>
          <BadgesRow />
          <Surfaces />
        </Section>

        <Section
          id="screens"
          title="Screens"
          intro="The audience TV, player devices, game browsing and the editor, all on the same tokens. The TV is read from a sofa: type scales with the frame, copy is short, and the board stays calm so the clue is the loudest thing in the room."
        >
          <div>
            <Subhead title="Audience TV">Every size is relative to the 16:9 frame. These are live: they run on the same game state as the prototype.</Subhead>
            <AudienceScreens />
          </div>
          <div>
            <Subhead title="Player devices">Six buzzer states and the Final wager. The pad is the whole screen; state is a word, an icon and a colour.</Subhead>
            <PlayerComposition />
          </div>
          <div className="space-y-12">
            <SeasonsComposition />
            <EditorComposition />
          </div>
        </Section>

        <Section
          id="players"
          title="Any number of players"
          intro="The app does not limit players. Each list, strip and standings screen is designed for a typical 3 and for 12 with long names, with fixed rules beyond that. Scores stay off the audience board unless the host turns them on."
        >
          <ManyPlayers />
        </Section>

        <Section id="host" title="Host on a phone" intro="The host runs the game one-handed from a sofa. Scores stay on top, the working area scrolls, and the next action is pinned to the bottom. These phones are live; tap through them.">
          <HostComposition />
        </Section>

        <Section id="final" title="Final Jeopardy, host flow" intro="Today the host sees a purple panel and has to infer progress from small badges. This gives each stage a name, a count and one action. The game rules and order are unchanged.">
          <FinalComposition />
        </Section>

        <Section id="adopt" title="Adoption plan" intro="Nothing in the v2 app changes until you approve. This is the order, so each step can ship and be checked on its own.">
          <AdoptionPlan />
        </Section>

        <Section id="decide" title="To approve" intro="Reply with changes, or approve, and the app is rebuilt screen by screen on these components.">
          <Decisions />
        </Section>
      </main>

      <footer className="border-t border-white/15 py-8">
        <p className="mx-auto max-w-[1320px] px-4 text-[0.9375rem] text-muted-foreground sm:px-8">
          Original design; no show logos, logotypes or proprietary typefaces. Fonts: Anton, Bitter, Barlow Condensed and Barlow, SIL OFL 1.1. Sample content is invented.
        </p>
      </footer>
    </div>
  );
}
