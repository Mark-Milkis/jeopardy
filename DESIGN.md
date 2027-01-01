---
name: Jeopardy Pro
description: An original broadcast-set design system for a living-room Jeopardy-style practice game, scaled from the TV to the host's phone.
colors:
  studio-950: "#05002e"
  studio-900: "#09004a"
  studio-800: "#0d0063"
  studio-700: "#110077"
  studio-600: "#120081"
  studio-500: "#2a22b8"
  studio-400: "#5a4da8"
  studio-300: "#a9a3e6"
  studio-200: "#d4d0fb"
  gold: "#f0a30a"
  gold-bright: "#ffc928"
  gold-deep: "#b87a00"
  gold-ink: "#1c1300"
  correct: "#0f7a14"
  correct-bright: "#6be27a"
  incorrect: "#b01212"
  incorrect-bright: "#ff8a8a"
  daily-double: "#a71371"
  media: "#29d3ee"
  paper: "#f4f4f8"
  paper-2: "#e6e6ee"
  ink: "#121319"
  ink-2: "#3a3c4f"
  rule: "#c3c3d2"
  grout: "#020202"
typography:
  board-value:
    fontFamily: "Anton, Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif"
    fontSize: "min(46cqh, 30cqw)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Anton, Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif"
    fontSize: "2.25rem to 3.75rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  clue:
    fontFamily: "Bitter, Rockwell, 'Roboto Slab', Georgia, serif"
    fontSize: "1.25rem (host), 5 to 8.2cqh (TV)"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.015em"
  button:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', 'Segoe UI', sans-serif"
    fontSize: "1.0625rem to 1.5rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.06em"
  label:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  body:
    fontFamily: "Barlow, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "3px"
  md: "4px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  touch-min: "44px"
  touch-primary: "72px"
  gutter: "16px"
  page-x: "32px"
components:
  button-primary:
    backgroundColor: "{colors.gold-bright}"
    textColor: "{colors.gold-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 20px"
  button-primary-xl:
    backgroundColor: "{colors.gold-bright}"
    textColor: "{colors.gold-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "72px"
    padding: "0 32px"
  button-secondary:
    backgroundColor: "{colors.studio-500}"
    textColor: "#ffffff"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "44px"
  button-correct:
    backgroundColor: "{colors.correct}"
    textColor: "#ffffff"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "44px"
  button-incorrect:
    backgroundColor: "{colors.incorrect}"
    textColor: "#ffffff"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "44px"
  board-cell:
    backgroundColor: "{colors.studio-600}"
    textColor: "{colors.gold}"
    typography: "{typography.board-value}"
    rounded: "0"
  badge-daily-double:
    backgroundColor: "{colors.daily-double}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
  field-paper:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
---

# Design System: Jeopardy Pro

The React 19 app in `client/src` uses Vite, Tailwind 4 and shadcn/ui. The design tokens live in `client/src/index.css`, the shared controls in `client/src/components/ui/` and the game components in `client/src/components/jeopardy/`. Use the [multiplayer lab](README.md#rehearse-a-multiplayer-game) to see the host, player and audience screens together.

## Overview

**Creative North Star: "The Lit Set"**

The product is one game shown on three surfaces: a TV that a room reads from across the floor, a phone the host runs one-handed, and a phone each player buzzes from. The system borrows the look of a game-show set (saturated studio blue, black grout between board cells, gold numerals under a hard black drop shadow) and keeps everything else quiet, so the clue is always the loudest thing in the room.

It is original work inspired by the broadcast, not a replica. It contains no logo, logotype, wordmark lettering, artwork or audio from the show, and none of its proprietary typefaces; open-licensed faces stand in for each type role. Sample content is invented.

Two surfaces carry the product. The **set** (deep blue, light text) is the board, the clue, the host and the player. **Paper** (near-white, black text) is for modals, forms, tables and the editor, where dense text has to stay legible. A single scope class swaps the colour tokens between them; components do not change.

**Key Characteristics:**
- Studio blue on black grout, with gold reserved for money and the one primary action.
- Hard offsets for depth: a black edge under buttons, a black drop under numerals. No soft glows, no blur.
- Condensed uppercase for everything you tap or read at distance; a slab serif only for clue text.
- 44px minimum touch targets on host and player, 72px for the host's main control.
- Type on the TV is sized in container-query units of the 16:9 frame, so one layout holds from a laptop to a 4K display.

## Colors

A single blue ramp, one gold, three signal colours and a paper pair. Gold is never decoration.

### Primary
- **Bright Gold** (#ffc928, `gold-bright`): the primary action, focus ring, headings and the active round. At most one gold button per screen.
- **Board Gold** (#f0a30a, `gold`): dollar values on the board and host value buttons. Contrast on a board cell is 6.1:1.
- **Pending Gold** (#b87a00, `gold-deep`): the "buzz sent, waiting" fill. Ink text on it is 5.1:1.
- **Gold Ink** (#1c1300, `gold-ink`): text on any gold fill (11.9:1 on bright gold).

### Secondary
- **Interactive Blue** (#2a22b8, `studio-500`): secondary buttons, selected editor category, links. White on it is 10.4:1.

### Tertiary
- **Judge Green** (#0f7a14, `correct`; tint #6be27a for rings and text on blue): CORRECT, armed buzzer, "connected". White on it is 5.5:1.
- **Judge Red** (#b01212, `incorrect`; tint #ff8a8a for text on blue): INCORRECT, destructive confirms, negative scores. White on it is 7.1:1.
- **Daily Double Magenta** (#a71371, `daily-double`): the Daily Double marker, host-only. White on it is 7.1:1.
- **Media Cyan** (#29d3ee, `media`): media-clue marker, sparingly.

### Neutral
- **Studio ramp** (`studio-950` #05002e page, `-900` #09004a bars and lists, `-800` #0d0063 inputs and popovers, `-700` #110077 category cells and table heads, `-600` #120081 board cells, `-400` #5a4da8 played clues, `-300` #a9a3e6 secondary text, `-200` #d4d0fb labels on blue).
- **Paper** (#f4f4f8) and **Paper 2** (#e6e6ee): modal and form surfaces. **Ink** (#121319) and **Ink 2** (#3a3c4f) are the text on them. **Rule** (#c3c3d2) is the divider.
- **Grout** (#020202): the black between board cells and the colour of every hard shadow.

### Named Rules
**The Gold Means Money Rule.** Gold appears on dollar values, the single primary action, focus and headings. It never decorates a surface.

**The Two Surfaces Rule.** Board, clue, host and player live on the set; modals, forms, tables and the editor live on paper. Do not put dense text on blue, and do not put the board on paper.

**The Word Plus Colour Rule.** Every status (correct, wrong, waiting, Daily Double, leader) carries a word or icon as well as a colour.

## Typography

**Display Font:** Anton (Impact, Haettenschweiler, Arial Narrow Bold, sans-serif)
**Clue Font:** Bitter Bold (Rockwell, Roboto Slab, Georgia, serif)
**Interface Font:** Barlow Condensed (Arial Narrow, Roboto Condensed, Segoe UI, sans-serif)
**Body Font:** Barlow (system-ui, Segoe UI, Roboto, sans-serif)

**Character:** A compressed grotesque for numbers and titles, a sturdy slab for the question, a condensed sans for controls and a plain humanist sans for reading. All uppercase condensed text is tracked open (0.06 to 0.08em) so it stays legible small.

### Hierarchy
- **Board value** (Anton 400, `min(46cqh, 30cqw)` of its tile, line-height 1): the dollar figure on a board cell, gold with a `0.06em 0.08em` black shadow.
- **Board category** (Anton, 14 to 40cqh of the header cell, chosen by `fitCategory()` from the title's length and longest word): white, uppercase, line-height 1.1.
- **Clue, TV** (Bitter 700, 5 to 8.2cqh, line-height 1.3, uppercase): steps down in four sizes by clue length.
- **Headline** (Anton, 2.25rem to 3.75rem, line-height 1): page and screen headings.
- **Subhead** (Barlow Condensed 700, 1.5rem, tracking 0.06em, uppercase): section subheads and list titles.
- **Clue, host** (Bitter 700, 1.25rem, line-height 1.375): the clue card on the host and player.
- **Button** (Barlow Condensed 700, 1.0625 to 1.5rem, tracking 0.06em, uppercase).
- **Label** (Barlow Condensed 700, 0.9375rem, tracking 0.08em, uppercase): field labels, table heads, badges.
- **Body** (Barlow 400/500, 1 to 1.125rem, line-height 1.5 to 1.65, 68ch max): everything else.
- **Caption** (Barlow, 0.8125 to 0.9375rem): helper text. Nothing below 13px.
- **Board category, phone** (Anton, 10 to 16px, uppercase, line-height 1.1): the one place type goes below the floors above. Six columns at 320px leave a header cell of about 50px, so the name is fitted with real text measurement (`fitHeader()` in `client/src/utils/phone.ts`). A name breaks only between whole words, or after a hyphen, a slash or an ellipsis (NOVELIST-, then PLAYWRIGHTS), and never inside a word. The type steps down from 16px to 10px until the name fits. At 10px a word that is still too wide is squeezed sideways (`scaleX`, down to 0.45), as the show squeezes long names, instead of shrinking further or breaking. Of the longest single words found in the J! Archive seasons, INTERNATIONALITIES and TELECOMMUNICATIONS (18 letters) fit whole at 320px at about half their width, PHOTOSYNTHESIS at about two thirds. Only a name that does not fit even then is cut by whole words, or, for one absurdly long word, with an ellipsis. It is a label, never the only way to read the name: its accessible name is the full title, and tapping the header opens it at reading size.
- **Clue, phone** (Bitter 700, 16 to 40px, line-height 1.3, uppercase): `fitClue()` measures the clue and takes the largest size that fits the card after the media. At 16px it stops shrinking and the card scrolls.

### Named Rules
**The Frame Rule.** On the TV every size is a container-query unit of the 16:9 frame (`cqh`, `cqw`). Padding must not sit on the element that is the query container, or the units shrink; put it on an inner element.

**The Four Roles Rule.** Display for numbers and titles, clue serif only for clues, condensed sans for controls, body sans for prose. A fifth face is not allowed.

## Layout

The game browser and editor use a centred `max-w-6xl` column with 16px gutters on phones and 24px from 640px.

The TV frame is a 16:9 size container. The board is a six-column grid with a 1.3-fraction header row and five equal value rows, with 0.7% gaps showing black grout. Scores are not on the board by default (see Any number of players); when the host turns them on, the grid gives up the bottom of the frame to a score strip, and category titles are re-fitted to the shorter header.

The host phone is a column: top bar (round, connection), a score summary, a scrolling work area, and a pinned action bar at the bottom with the main control. The pick-a-clue view stacks categories as rows of five 48px value buttons instead of a six-column grid. Final Jeopardy adds a four-step progress row (Wagers, Clue, Reveal, Finish) under the top bar. Sheets (all scores, game menu) rise from the bottom of the phone, leave the bar visible and close with a 44px button.

The version is a muted Barlow caption, not an action or a game status. The home footer groups it with the credits, with `dev` after the number on development builds. The host's Game menu shows the full version under About.

Tables collapse below 768px into stacked, labelled rows through a `data-label` on each cell, so nothing scrolls sideways. Dialogs are full screen under 640px and a centred 42rem sheet above.

Spacing follows the 4px scale. Interactive targets are at least 44px; the dense `sm` button (36px) is allowed only in desktop tables and becomes 44px on phones.

## Elevation & Depth

Hard offsets, never glows. Depth is a stack of black edges and drops, like lit signage and physical keys.

### Shadow Vocabulary
- **Key** (`box-shadow: 0 3px 0 0 #020202`): under every filled button. On press the button moves 2px down and the shadow shrinks to `0 1px 0 0 #020202`.
- **Numeral drop** (`text-shadow: 0.06em 0.08em 0 #020202`; large `0.05em 0.07em 0 #020202`): on gold numerals and white titles over blue.
- **Tile** (`inset 0 0 0 1px rgb(255 255 255 / 0.08), inset 0 -0.8vh 1.6vh rgb(0 0 0 / 0.28)`): the quiet bevel on board cells.
- **Sheet** (`0 0.3rem 1.5rem rgb(2 2 2 / 0.55)`): TV frame, host sheets, lab panels, dialogs, popovers.
- **Armed pulse** (`armed` animation, 0.9s loop): the open buzzer's ring. It is the only looping glow, and it is a state signal.

### Named Rules
**The Hard Edge Rule.** A shadow is a solid black offset or a flat sheet shadow. No blurred coloured glows, no glass blur.

## Shapes

Crisp and small: 3px on small marks (checkboxes, tab triggers, value buttons), 4px on controls (buttons, inputs), 8px on panels and cards, 12px on player tiles and 16px on the buzzer pad, full only on badges, switches and progress. Board cells are square with black grout between them. Borders are 2px on controls so they survive a distant glance; dividers are 1px.

## Components

shadcn/ui components restyled in place (Radix primitives for keyboard and screen-reader behaviour). Tokens flow through the standard shadcn variables, so a new component inherits the look.

### Buttons
- **Shape:** 4px radius, 2px border, uppercase condensed label (Barlow Condensed 700, tracking 0.06em), a hard key shadow under filled variants.
- **Variants:** default (bright gold), secondary (interactive blue), correct, destructive (red), outline, outline-destructive, ghost, link.
- **Sizes:** sm 36px, default 44px, lg 56px, xl 72px (the host's main control), icon 44px, icon-sm 36px.
- **Hover:** a brightness lift on filled variants; a faint fill on outline and ghost. Pointer devices only.
- **Pressed:** moves down 2px, the key shadow closes.
- **Focus:** a 3px gold outline with 2px offset, on every interactive element, always visible.
- **Disabled:** 45% opacity, no pointer events, and the screen says why in a note beside it.
- **Loading:** a spinner is added before the label, which stays; the control is disabled and `aria-busy`.

### Fields
- **Style:** 44px high, 2px border (`--input`: white at 45% on the set, #6f7088 on paper, both 4:1 or better), 4px radius, filled with the `--field` colour.
- **Focus:** the border turns to the ring colour and a 3px ring at 40% opacity is added.
- **Error / Disabled:** a red border and ring with a text message below; disabled drops to 50%.
- **Labels:** real labels above the field in the label style; placeholders never carry meaning.

### Badges and status
Pill with a 1px border, label type 13px, always a word (Connected, Waiting, Locked, Daily Double, Image). Variants: default gold, secondary blue, outline, wait (dashed), ok, bad, warn, dd, media.

### Cards, alerts, tables, dialog
- **Card:** 8px radius, 1px border, studio-900 fill, 20px padding, never nested.
- **Alert:** 2px tinted border, icon, title and a plain next step.
- **Table:** studio-700 head with gold labels; stacks below 768px.
- **Dialog (paper):** blue header with a 3px gold rule, scrolling body, footer on paper-2; full screen on phones.

### Board (signature)

**Older TV entry (`/tv`).** Match the board's colours, hard shadows and self-hosted Anton, Bitter and Barlow Condensed faces. Use the same stage, tile and podium gradients as `index.css`, but plain CSS and viewport units on the full-screen display. Flex columns and margins replace grid and gap; a static sunburst replaces the rotating Daily Double. The four-place code entry has a large pointer keypad with gold focus, a white outline and arrow/OK navigation. Do not depend on hover, a software keyboard or any Tailwind utilities here.
Square studio-600 cells on grout, gold value centred, played cells blank. Nothing about scores is on the board by default; an optional thin bar names the player in control (the round's first picker, then the last correct answerer; a Daily Double player keeps control), and never shows a score. Daily Double has a rotating sunburst behind a pulsing two-line headline; both stop under reduced motion. While a player is answering, a gold bar under the clue names them.

### Host control panel (signature)
A score summary on top, clue and host-only answer in a card, one 72px primary action pinned at the bottom. Judging puts Incorrect and Correct side by side with the point value stated, Cancel buzz below as a ghost. Who buzzed first is the headline; later buzzers are summarised in one line, never listed in full.

### Host on a large screen (signature)
From 1024px wide the host gets a second layout instead of a stretched phone. The main area is the host-only board: every tile shows its value, as much of the clue as fits, the response in gold and a badge for Daily Double or media, with the full clue and response in a tooltip. Tiles for played clues go dark and, while a clue is open, the board is disabled and the open tile is ringed in gold. A 22 to 26rem sidebar holds all the scores (a scrolling two-column grid with Manage players) above the same step panel the phone shows (pick, clue, judge, Daily Double, round end, Final). During Final Jeopardy, round end and game over the board is replaced by a wide panel: the clue and response on one side and the per-player list (wagers, answers, reveal order) on the other. Tablets in portrait (768 to 1023px) keep the phone layout, centred at 42rem.

### Final Jeopardy host (signature)
A progress row of four named steps and, per step, one list or one card and one primary action. Wagers shows a count and which players are locked, with waiting players first; Clue shows how many answers are in; Reveal puts one player on the TV at a time (name, response, wager) with Incorrect and Correct, plus a compact queue in the TV's order (lowest score first). The judged player stays on the TV until the host taps "Reveal next", so the verdict can be read. The last step shows a winner card and the full ranking. The rules, order and actions are the same as v2; only the presentation and the explicit "Reveal next" pacing are new.

### Player buzzer (signature)
The pad is the whole screen. Six states, each a word, an icon and a colour: closed, armed (pulsing ring), buzz sent, first in, too slow, early penalty.

### Player boosts
In **Players and scores**, **Boosts** expands in place next to the player's score. The three choices (head start, early-press lockout and cost of a miss) and first-letter hint switch apply immediately. The same controls live in the lab's seat settings. The host sees the actual deduction before judging. No boost changes a wager.

A lightning bolt beside a name marks a boosted player on the host, phones and audience board. Only a boosted player's header uses the gold **Boosts** button with the bolt. Other phones show **Room boosts** in muted text. Both open the list with the player's own rules first, even with scores hidden.

**Standard** displays the room lockout (normally 3 s). A player can instead have 2 s, 1 s, 0.5 s or **Off**. Say how long an early press costs on that phone. With **Off**, keep **Wait** inert and tell the player to tap again on green. A penalty delays only the penalized pad; keep the head start running for everyone else. The green pad and haptic cue follow the server's per-seat status. Show a private hint in gold above the full pad or beneath the phone clue, never in the status bar. Keep the compact pad the same size. Daily Double and Final hints wait for the clue.

### Phones-only rooms (signature)
A room can drop the shared board: the host picks "Play with a TV" or "Phones only" when hosting and can switch in the Game menu. In a phones-only room the player's phone is a named size container (`phone`), so a real phone, a phone on its side and the multiplayer lab's seats lay out from their own size, and the column is centred at 42rem on a tablet. The pieces are in `components/jeopardy/phone.tsx` and the stages in `components/PhoneGame.tsx`; the TV room keeps the full-screen pad above.

- **Pick.** The real board, six columns by five rows at any width, fills the space under a "Host picks" or "{Name}'s pick" bar. The bar turns gold, and the tiles gain a gold edge, on the phone of the player who may tap. Tile values are Anton in `6cqw`. Under it, when the host shows scores, a strip of the leaders and an "All N" button for the full ranking in a sheet.
- **Clue.** The clue is the hero: category and value, then the text in the clue face, then its media. Images show inline, audio and video wait for a tap on each phone. A 56px status bar of fixed height says what is happening (host reading, buzzers open, who missed, who is answering), then a compact 64px pad. The clue stays on screen when the buzzers open and while someone answers; the card never resizes, so the pad never moves. On a phone on its side the pad moves to a column beside the clue.
- **Response.** For six seconds after each clue every phone shows who got it (or "Nobody got it"), the amount and the correct response in gold, with the standings strip when scores are on. The player who picks next gets a "Show board" button. The server ends the card, so every phone drops it together.
- **Daily Double, round break, Final.** The sunburst Daily Double card names the player wagering, then the clue shows with "Only {Name} answers this one." The round break shows the standings, or only the player's own score and rank when scores are off. The Final reveal shows one player's response, wager, verdict and new total at a time.

Every state keeps its word, icon and colour pairing, and the player's own score is always in the header.

**The Phone Pad Rule.** In a phones-only room the buzzer is 64px tall with a one-line hint, so the clue can stay readable above it. Never shrink the pad below 44px of touch height.

## Any number of players

The app has no player limit. Every place a player appears has a rule that holds from 3 players to well past 12, so no screen can overflow, truncate a name to nothing or grow unbounded. The app was driven through a full game at 3 players, at 12 players with long names, and joined by 30 players.

| Where | Rule |
| --- | --- |
| Host score bar | Up to 4 players: one chip each. More: one summary bar naming who is answering or in control, plus a "Scores · N" button that opens the all-scores sheet. |
| All-scores sheet | Join order or by score. A search field appears above 6 players. Every row has a rank, the full name (wrapping, never truncated), the score and 44px minus and plus controls ($100 corrections). Add player is at the end. |
| Judging | Whoever buzzed first is the headline. The others are one line: the first three with their delay, then "+N more". Misses are one comma-separated line. |
| Daily Double and Final lists | The Daily Double player list scrolls and has search above 6. The Final wager and answer lists scroll, with waiting players first so the missing ones are visible. Reveal and judging is always one player on the TV at a time with a compact queue, so the work does not grow with the player count. |
| Player's own phone | Name, score and rank among N; the top five with the player inserted if outside them. No other players' state. |
| Audience score strip (optional) | 1 row up to 6 players; 2 to 4 rows of up to 8 above that, tile height 18, 22, 28 or 32% of the frame. Names wrap to two lines then clamp; the score stays large. Above 32 players the strip shows 31 tiles and a "+N more" tile. |
| Host, large screen | All scores in a scrolling two-column grid in the sidebar, with Manage players opening the same all-scores dialog as the phone. |
| Rank | Ties share a rank: seven players on $0 behind a leader are all "2nd", not 2nd to 8th by join order. A player who ties the lead is told "You tied for the win". |
| Standings and game over | Up to 5 players: cards. More: a ranked list in 2 columns (3 columns above 16), row height from the container. Every tied leader carries the "Leader" or "Winner" flag, and the flag is a label, not colour alone. |
| Missing and offline players | A badge on the row and "N of M connected" in the host bar. In Final Jeopardy a missing wager plays for $0 and a missing answer shows "No response". |

## Board settings

Settings the host controls from the Game menu (the hamburger in the host bar). They change what the TV and the phones show and nothing about how the game is played.

- **How you play** (chosen when hosting, switchable here at any time). "Play with a TV" is the default. "Phones only" removes the need for a shared board: every phone shows the board, the clue and the response. The audience board still works if someone opens it. Switching mid-game keeps the game; switching back to TV clears a response card that was on screen.
- **Let the player in control pick** (phones-only rooms, off by default). The player in control taps the next clue on their phone, the first clue of a round included. The host can still open any clue. Only the player in control, while the board shows, can pick; the server refuses everyone else.
- **Show scores on board** (off by default; "Show scores on phones" in a phones-only room). Off: the board is the board, and clues, standings between rounds and the final reveal are the only places scores are named. On: the score strip described above sits under the board, during clues the answering player's tile turns gold and players who already missed are dimmed, and round-end shows full standings instead of a break card. On phones the strip lists the leaders with an "All N" button; a player's own score is in the header whatever the setting.
- **Show who's in control** (on by default). A thin bar under the board names the player who picks next. It never shows a score. Each round starts with the show's first picker, in every room type: a random player in Jeopardy!, and in Double Jeopardy! the player with the lowest score (a tie goes to the player listed first, the leftmost podium). After that "in control" is the last player to answer correctly, and a Daily Double player keeps control. Final Jeopardy! has no pick, and with no players nobody is in control and the host opens the first clue. The server tracks it as `controlPlayerId`, with `missedPlayerIds` (who already answered the open clue) alongside it. In a phones-only room where players pick, the bar is always shown, since it says who may tap.

Game over always shows the standings, whatever the setting.

## Do's and Don'ts

### Do:
- **Do** use gold (#ffc928) for the one primary action per screen and for money.
- **Do** keep the board, clue, host and player on the set, and modals, forms, tables and the editor on paper.
- **Do** build TV layouts in `cqh`/`cqw` on a 16:9 container and keep padding off the container element.
- **Do** give every status a word or icon and a colour.
- **Do** keep touch targets at 44px or more; use `xl` (72px) for the host's main control.
- **Do** respect `prefers-reduced-motion`; the global rule collapses animation and transition durations.
- **Do** use `fitCategory()` to size board category titles so long names wrap instead of shrinking to nothing.
- **Do** design every list, strip and standings screen for 3 and for 12 players with long names, and give it a rule for more.
- **Do** keep scores off the audience board unless the host turns "Show scores on board" on.

### Don't:
- **Don't** use any show logo, logotype, wordmark, artwork, audio or proprietary typeface (Swiss 921, Korinna, DIN Condensed).
- **Don't** add soft glows, glass blur, gradient text or side-stripe borders.
- **Don't** nest cards, or put a kicker above a heading.
- **Don't** introduce a fifth type face or set body copy in the condensed faces below 16px.
- **Don't** put gold on non-money, non-primary surfaces, or two gold buttons on one screen.
- **Don't** cap the number of players, or truncate a player's name to a few letters where wrapping is possible.
- **Don't** rely on hover for meaning; touch devices have none.

## Reference research

Collected 24 Dec 2026. Observations are measured from the sources; every design choice is ours.

**Sources**
- https://www.jeopardy.com/play/j6: the official digital game. Its text lists the fonts Swiss921BT, Korinna and DINCond Light/Bold, and its stylesheets declare them. A digital reference, not confirmed television specifications.
- https://www.jeopardy.com/jbuzz/behind-scenes/what-season-43-inside-jeopardy: an official look at the Season 43 set.

**Observed, then chosen**

| Role | Observed on the J!6 page | Our choice |
| --- | --- | --- |
| Board and cell blue | #120081, categories #110077, clue panel #110075 | `studio-600` #120081, `studio-700` #110077, a full ramp from #05002e to #d4d0fb |
| Dollar values | #e68e00 with a 0.1em hard black text shadow | `gold` #f0a30a with a 0.06em 0.08em shadow; contrast checked on the cell |
| Correct / incorrect | #159c18 / #be1515 | #0f7a14 / #b01212 so white text clears 5.5:1 and 7.1:1 |
| Accent | #a71371 | `daily-double` #a71371, used for the Daily Double marker |
| Buttons | uppercase condensed, 2px translucent white border, rounded 0.3em | same character, 4px radius, gold primary, hard key shadow |
| Light surface | #e2e2e2 with #121319 text | `paper` #f4f4f8 with `ink` #121319 |
| Set (Season 43 image) | deep blue and violet walls, cyan and magenta trim, warm orange accents, black floor | blue ramp, magenta and cyan used only as markers; no imagery copied |

**Fonts (all SIL Open Font License 1.1, self-hosted WOFF2 in `client/src/public/fonts`, Latin subset, `font-display: swap`; licence texts ship beside the files)**
- Anton (The Anton Project Authors, https://github.com/googlefonts/AntonFont): stands in for the extra-condensed grotesque on the board.
- Bitter 400/700 (The Bitter Project Authors, https://github.com/solmatas/BitterPro): stands in for the clue serif.
- Barlow Condensed 500/600/700 and Barlow 400/500/600 (The Barlow Project Authors, https://github.com/jpt/barlow): stand in for the DIN-style condensed sans and body.

Candidates compared in a rendered specimen before choosing: Anton, League Gothic, Bebas Neue, Antonio, Oswald, Fjalla One; Bitter, Kadwa, Gelasio, Arvo, Rokkitt, Alike, Domine, Noticia Text, Zilla Slab.

## App implementation

**Foundation**
1. React 18.2 to 19 (`react` 19.3, `@types/react` 19). The shadcn components use the React 19 ref-as-prop style.
2. Tailwind through Vite (`tailwindcss` 4 and `@tailwindcss/vite`). The Tailwind CDN script and the import map are gone from `client/src/index.html`; tokens, the `paper` scope and state variants live in `client/src/index.css`.
3. shadcn dependencies: `radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`, `lucide-react`. The `@/` alias points at `client/src`; components are in `client/src/components/ui/`, the helper in `client/src/lib/utils.ts`.
4. Fonts: four self-hosted WOFF2 families and their licence texts in `client/src/public/fonts`, preloaded from `index.html`. No external font requests.

**State and server changes the UI needed** (all in `server/sockets/gameSocket.js` and `client/src/services/gameService.tsx`)
1. `showScoresOnBoard` (default false) and `showControl` (default true) in the game state, changed from the host menu through the existing settings update.
2. `maxPlayers` removed. Any number of players can join, from the join screen or the host.
3. `controlPlayerId` (last correct answer; a Daily Double player keeps control), `missedPlayerIds` (who already answered the open clue) and `finalAnswerCorrect` (so the Final verdict and its amount survive a refresh). Each player gets one attempt per clue: once in `missedPlayerIds` the server ignores their buzzes and keeps them out when the buzzers re-open, until the next clue. The host's scores mark them "Out", the player's pad says so, and the TV strip dims them.
4. `host:returnToBoard`: closes an open clue without marking it played. Used by "Back to board" on the host.
5. `host:resetGame` takes `keepPlayers`. "Reset game" in the menu keeps the players with zero scores and keeps the three board settings.
6. `alert()` calls in the client service became an in-page notice.
7. `player:submitDailyDoubleWager` `{ gameId, playerId, amount }`: the Daily Double player locks their own wager on their phone ($5 to the larger of their score and $1,000, or $2,000 in Double Jeopardy!; the server checks the phase, the player and the range). It is stored as `dailyDoubleSubmittedWager` and the host sees it live, then shows the clue with it. If the phone is offline the host enters the wager; while it is online the host can still choose "Enter wager for them". The audience board says "wagering", then "wager locked".
8. "Back to board" on the round-end screen uses `host:continueFromRoundEnd`, which now only acts from the round-end screen and reopens the same round with its played clues and control intact. Useful after "End round early".
9. `host:loadGame` replaces the old reset-then-start sequence. The server keeps all three rounds of a library game and reports `loadedGame` `{ id, title, rounds }`, so a host refresh still starts the game's own Double Jeopardy! and Final Jeopardy!. Loading is a new game in the same room: players stay, scores go to $0, and the host sees "Loaded {title}. 3 players stay in, with scores reset to $0." The round-end button names the next round the game has and reads "End the game" when none is left.
10. Season lists always show a Status column: "Complete" or "N clues missing" (of 61). J-Archive's season page has no completeness marker, so `GET /api/games/:id/status` checks each game page. The list asks only for rows on screen, two at a time, and skips rows scrolled away before their turn; the server fetches one game at a time about 1.2 s apart, refuses with 429 when 40 are waiting, and remembers results in `.data/game-status.json` (incomplete games are rechecked after a week). Opening a preview records the status too. Custom games are counted from their files.
11. Phones-only rooms: `phonesOnly` and `playerPicks` (both default false; `game:create` accepts them as `{ settings }`, `host:updateSettings` switches them, and `host:resetGame` and `host:loadGame` keep them), `player:pickClue` (the player in control opens a clue; refused otherwise with `game:denied`) and `lastReveal` `{ clueId, answer, until, playerId, correct, amount, dailyDouble? }`, set when a clue closes and cleared by the server after six seconds.
12. Non-host payloads are trimmed in every room, TV or phones-only (`publicState` in `server/sockets/rooms.js`). A clue reaches players and the board as `{ id, categoryId, value, isCompleted }`; its text and media arrive only while it is the open clue (a Daily Double's only once the host shows it), and `isDailyDouble` only for the open clue. The host still receives everything. Before this, a player could read every unplayed clue and find the Daily Doubles from the socket payload.
13. Final Jeopardy! wagers and responses stay private until the reveal, in every room. Boards and other phones are sent no one else's wager or response: each player carries only `finalWagerLocked` and `finalAnswerLocked` (true once entered, never the value), which is all the "submitted" indicators need. A player's own wager and response are released when the host's reveal puts them on screen (the Final reveal step with that player featured, or once judged) and are withheld again when the game ends. A player's own phone is always sent their own, including after a reload. Only phones holding private entries or a first-letter hint receive a personalized state. The host receives all entries but no hint.
14. Each round starts with the show's first picker (`firstPicker` in `server/sockets/gameSocket.js`): `host:startRound` sets `controlPlayerId` to a random player in Jeopardy! and to the lowest score in Double Jeopardy! (a tie to the player listed first), and nobody for Final Jeopardy! or with no players. `host:loadGame` does the same for the first round of the loaded game, whose scores are all $0. Before this, control was empty at the start of every round and the host opened the first clue.

**Screens**
Audience board and clues (`BoardView`, `components/jeopardy/board.tsx`), host (`HostView`, `components/host/`), player (`PlayerView`, `components/jeopardy/buzzer.tsx`), home, seasons, season detail, game preview dialog, editor and multiplayer lab are all on the system. Shared selectors are in `client/src/utils/game.ts` and the layout hooks in `client/src/hooks/useMedia.ts`.

Each screen was driven at 3 and at 12 players, scores on and off, at 390px, 768px, 1024px, 1440px and TV size, and joined by 30 players. Game logic, sockets and routes are otherwise as they were.

- Known gap this resolves: in v2 the host's "Reveal Clue" button during Final Jeopardy opened nothing (it called `openClue('final-clue')`, while loaded games use `fj-` ids). The Final stepper's "Show clue" opens the Final round's clue found in the current game state, so it works for loaded and generated games alike.

## Limitations

- Phones-only rooms were driven in Chrome through the multiplayer lab and real player pages at 320, 390, 360 and tablet widths (and on its side at 844x390), with 3 and 12 players. Real phones (iOS Safari, Android Chrome), audio autoplay rules and haptics were not exercised. The category header's 10px floor and 0.45 squeeze are a deliberate trade-off, tested against the longest names in the J! Archive seasons and not measured for every language; a word longer than anything on the show is cut with an ellipsis.
- A round's first picker is drawn from the players present when the round starts (for the first round, when the game loads). Someone who joins later is not considered, and with nobody present nobody is in control, so the host opens the first clue. Connection state is not checked, as for every other change of control: if the first picker is offline the host opens the first clue.
- The Final Jeopardy correct response is never sent to phones (the server sends it only to hosts), so the phone reveal shows what each player wrote, their wager and the verdict, like the TV. Other players' Final wagers and responses are not sent until the reveal shows them. `dailyDoubleSubmittedWager` is still part of the state every player receives, so the board can say "wager locked".
- Verified in Chrome only (headless Chrome at 390, 768, 1024, 1280, 1440 and 1920 wide). Safari, Firefox and real phones are untested; container-query units need a current browser (Safari 16+, Chrome 105+).
- Players in the verification runs were real browser pages for the host, the board and one player, and socket.io clients for the rest. Real buzzer latency across a network, wake lock and haptics on a phone were not exercised.
- The audience board shows the player's Final Jeopardy response and, after judging, the verdict and score. Only the host receives the clue's correct answer.
- A loaded game is held in server memory, like the rest of the game state, so restarting the server clears it.
- Clue images come from the game's media URLs through the server's `/media` route and need network access to the source. Offline, the host and the TV show an "Image unavailable" notice instead of a broken image.
- The TV frames and the board were checked by measurement at 1280x720, not on a real television.
- The sample game `games/00test.json` had five strings stored with Windows-1252 bytes read as Mac Roman ("ìCan you see anything?î", "Eva PerÛn", "Itís", "OíHara"); their `clue_html` entities were right. The data is repaired. Games fetched from J-Archive were checked and arrive correctly encoded, so the app itself needed no change.
