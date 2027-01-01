# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **The host (and tinkerer).** One person at a laptop or phone who runs the game: loads a game, opens clues, arms the buzzers, judges responses, handles Daily Doubles and Final Jeopardy, and fixes scores. They also pick or build games in the seasons browser and the editor. They are reading the host screen under time pressure while talking, often with a phone or tablet in hand.
- **Contestants.** Friends, family or study-group members playing from their own phones, using the buzzer, wager and Final Jeopardy answer screens.
- **The room.** A shared display (TV, projector or second monitor) running the board view, read from across a room. Optional: a game can run phones-only, with no shared display, for a video call or a room without a screen.

## Product Purpose

A practice simulator for Jeopardy!-style games. It loads real archived games (J! Archive), custom games built in the editor, and runs them live over Socket.IO with a host console, phone buzzers and an audience board. Success is a practice session that feels like the real format (board, clue reveal, buzzing, Daily Doubles, Final Jeopardy) without the host fighting the software.

## Positioning

A self-hosted, no-account practice game that reproduces the structure and timing of the TV format, including fair-buzz arbitration and Final Jeopardy wagers and reveals, for a living-room or classroom audience.

## Operating Context

- The host console, player phones and the audience board are three separate browser views of one live game. In a phones-only room the phones show the board, the clue and the correct response themselves, and the audience board is optional.
- Games come from J! Archive seasons and episodes or from the in-app editor. Clue text, category names, media and comments come from archive data and are often long.
- The audience board is shown on a distant screen; phones are held in one hand. A player's phone only ever receives the clue that is open, never the clues still to come or where the Daily Doubles are.
- Runs in Docker or on a local network; deployed builds are served by the Node server.

## Capabilities and Constraints

- Preserve all game logic, socket events and workflows; the visual system must not change behavior.
- Do not use Jeopardy! logos, logotypes, audio, imagery or proprietary typefaces. The look is inspired by the broadcast, not a copy of protected assets.
- The active frontend is the React application in `client/src/`.
- Older smart TVs (Samsung 2018+, Chromium 56+) need only a remote-operated code entry and the complete audience board. Offer `/tv` directly and route home and board links there when size containers or container units are missing. Explain that other screens need a newer browser. Keep working browsers, including iOS 16 Safari, on the regular app.
- Final Jeopardy host flow: wagers, clue and answers, reveal and judge, game over. Intended behavior must not change.
- Mixed-age games: the host can give individual players a 0.5, 1 or 2 second head start, a custom early-press lockout (2, 1 or 0.5 seconds, or Off), a smaller loss for ordinary misses (half, nothing or stop at $0), or a private first-letter hint. Everyone starts with the room rules. Off ignores early presses rather than saving them. A lockout delays only the affected player's pad, not the head-start schedule. Boosts follow the seat across resets that keep players and library loads. Show who has boosts, never someone else's hint. Open the actual buzzer early rather than adjusting race results. Keep one attempt per clue and full stakes on wagers.

## Brand Commitments

The product is a fan-style practice tool. Its name stays "Jeopardy Pro", as in the app title and README. It carries no official affiliation and uses only original artwork and open-licensed fonts.

## Evidence on Hand

- Public reference pages: https://www.jeopardy.com/play/j6 and https://www.jeopardy.com/jbuzz/behind-scenes/what-season-43-inside-jeopardy (research notes are summarised in `DESIGN.md`).
- Real archive games are fetched at runtime; this repo carries no screenshots of the real show and none should be fabricated.

## Product Principles

1. The audience board is read from across a room; legibility at distance beats ornament.
2. The host console is a control surface: one obvious next action, large touch targets, nothing that hides game state.
3. Every screen should feel like the same broadcast set: blue field, gold values, hard shadows, restrained motion.
4. Never trade game correctness for visual flourish.

## Accessibility & Inclusion

Text contrast of at least 4.5:1 (3:1 for large display text), visible keyboard focus, touch targets of at least 44px on host and player screens, and respect for `prefers-reduced-motion`. Correct and incorrect states are never signalled by color alone.
