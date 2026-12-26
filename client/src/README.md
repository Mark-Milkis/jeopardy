<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Jeopardy Pro v2 - React Frontend

Modern React + TypeScript frontend for Jeopardy Pro with real-time Socket.IO integration.

## Quick Start

**Prerequisites:** Node.js 22.12 or later, backend server running on port 3000

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```

3. Open browser to the URL shown (typically http://localhost:5173)

## Application Routes

- **`/#/`** - [Host or join a room](../../README.md#host-or-join-a-room), show the board, browse games or edit a custom game
- **`/#/board/CODE`** - Audience lobby with QR code, then the TV board
- **`/#/play/CODE`** - Player sign-in and buzzer
- **`/#/host/CODE`** - Host controls on an authorized device, with room-specific library and editor routes
- **`/#/lab`** - Creates a [multiplayer lab](../../README.md#rehearse-a-multiplayer-game) room with isolated player sessions, bots, host and audience board (Vite dev server or builds with `VITE_ENABLE_LAB=true`)

## Socket.IO Integration

`game:create` returns a four-digit `gameId` and private `hostKey`. Other sockets call `game:join` with the code and role (`host`, `player`, `board`), supplying the host key or a saved `playerKey` when applicable. A new player then sends `player:join` with `playerName` and receives `player:joined`. Authenticated sockets are bound to one room. `gameState:update` excludes clue answers except on host sockets. `game:closed` ends the session.

**Connection Status:**
Check the browser console for `Connected to Socket.IO server` message.

## Development

```bash
npm run dev        # Start dev server
npm run build      # Build for production
npm run preview    # Preview production build
npm run typecheck  # tsc --noEmit
```

To check the host wake lock across the library, preview, and editor, run `python client/tests/host_wake_lock.py VITE_URL` from the repository root with both dev servers running. Use Vite's localhost URL. This optional browser test needs Python Playwright and Chrome; it uses a real room and native wake lock but supplies local game fixtures.

## Design system

Styling is Tailwind 4 (through `@tailwindcss/vite`) with shadcn/ui components restyled to the app's look. Tokens, the self-hosted fonts and the `paper` surface for forms live in `index.css`; components are in `components/ui/` (primitives), `components/jeopardy/` (TV board, clue and buzzer pieces) and `components/host/` (host panels). The palette, type roles, layout rules and the "any number of players" rules are in [`/DESIGN.md`](../../DESIGN.md).
