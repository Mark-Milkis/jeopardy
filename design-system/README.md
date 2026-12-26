# Design system prototype

A standalone, clickable prototype of the Practice Game design system. It plays a whole game on local sample data with no server: you run it as the host and watch the audience board and a player's phone react. It is the approved reference for the system, now built into the app (`client/src`, `server/`); it is kept intact and is not part of the app's build or Docker image. The decisions and rationale live in [`/DESIGN.md`](../DESIGN.md).

Stack: React 19, Vite 7, Tailwind CSS v4, shadcn/ui (restyled in `src/components/ui`), Radix UI primitives.

```
npm install
npm run dev      # http://127.0.0.1:5180
npm run build    # typecheck and production build
```

## Routes

| Route | What it shows |
| --- | --- |
| `/` | Hub: host phone, player phone and audience TV side by side (tabs below 1280px) with the prototype controls |
| `/host` | The host app, full screen on a phone |
| `/board` | The audience TV, 16:9, with a full-screen button |
| `/player` | One player's phone |
| `/guide` | The static style guide: tokens, components, every screen at 3 and 12 players, the Final flow, adoption plan |

Open `/board` in a second window and it stays in sync with the hub: state is stored in `localStorage` (`practice-game-prototype-v1`). "Reset game" in the prototype controls clears it.

## Layout

| Path | What it holds |
| --- | --- |
| `src/index.css` | All tokens: palette, fonts, shadows, motion, the `paper` surface scope, state variants |
| `src/components/ui/` | shadcn/ui components restyled to the system |
| `src/components/jeopardy/` | TV components (board, clue, Daily Double, Final, standings, score strip) and the buzzer pad gallery |
| `src/game/` | Rules and state (`engine.ts`), React store (`store.tsx`), sample content (`data.ts`), seeded states for the guide (`presets.ts`) |
| `src/proto/` | The three apps: `host/`, `player/`, `tv.tsx`, plus the prototype controls and the phone frame and sheet |
| `src/pages/` | Hub, site header and the style guide page |
| `src/sections/` | Style guide sections: foundations, components, screens, admin, adoption plan |
| `public/fonts/` | Self-hosted WOFF2 files and their SIL OFL licence texts |

Sample data in `src/game/data.ts` is invented. No show logos, logotypes or proprietary typefaces are used.
