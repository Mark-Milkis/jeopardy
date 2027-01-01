import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, useLocation, useNavigate } from 'react-router-dom';
import { AudienceBoard } from '../components/BoardView';
import { GameProvider } from '../services/gameService';
import * as screens from './screens';

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Delete'];

function Keypad() {
  const navigate = useNavigate();
  const [code, setCode] = React.useState('');
  const keypad = React.useRef<HTMLDivElement>(null);
  const enter = React.useCallback((key: string) => {
    const next = key === 'Delete' ? code.slice(0, -1) : key === 'Clear' ? '' : code + key;
    if (next.length === 4) navigate(`/board/${next}`);
    else setCode(next);
  }, [code, navigate]);

  React.useEffect(() => {
    const buttons = keypad.current!.getElementsByTagName('button');
    function onKey(event: KeyboardEvent) {
      const n = event.keyCode;
      const digit = n >= 48 && n <= 57 ? n - 48 : n >= 96 && n <= 105 ? n - 96 : null;
      if (digit !== null || /^[0-9]$/.test(event.key)) {
        event.preventDefault();
        if (!event.repeat) enter(digit === null ? event.key : String(digit));
      } else if (n === 8 || n === 46) {
        event.preventDefault();
        enter('Delete');
      } else if ((n >= 37 && n <= 40) || n === 13 || event.key === 'OK') {
        event.preventDefault();
        const i = Math.max(0, Array.prototype.indexOf.call(buttons, document.activeElement));
        if (n === 13 || event.key === 'OK') {
          if (!event.repeat) buttons[i].click();
          return;
        }
        const row = Math.floor(i / 3);
        const col = i % 3;
        const x = n === 37 ? (col + 2) % 3 : n === 39 ? (col + 1) % 3 : col;
        const y = n === 38 ? (row + 3) % 4 : n === 40 ? (row + 1) % 4 : row;
        buttons[y * 3 + x].focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enter]);

  return (
    <main className="home">
      <h1>Jeopardy Pro</h1>
      <p>Enter the four-digit game code to show the board</p>
      <output aria-live="polite">{(code + '----').slice(0, 4)}</output>
      <div className="keypad" ref={keypad}>
        {keys.map(key => (
          <button key={key} autoFocus={key === '1'} onClick={() => enter(key)}>{key}</button>
        ))}
      </div>
    </main>
  );
}

function Tv() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    // Some remotes send OK without first moving focus to the only link.
    function onKey(event: KeyboardEvent) {
      if (event.target !== document.body || (event.keyCode !== 13 && event.key !== 'OK')) return;
      document.querySelector<HTMLAnchorElement>('.room-status a')?.click();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (/^\/(board\/?)?$/.test(pathname)) return <Keypad />;
  const match = /^\/board\/(\d{4})\/?$/.exec(pathname);
  if (!match) return (
    <main className="room-status">
      <h1>This browser is too old for this screen</h1>
      <p>Use a phone or computer to join or host a game. You can still show the board here.</p>
      <Link to="/" autoFocus>Show the board</Link>
    </main>
  );
  return (
    <GameProvider key={match[1]} roomId={match[1]} role="board">
      <AudienceBoard screens={screens} />
    </GameProvider>
  );
}

createRoot(document.getElementById('tv')!).render(<HashRouter><Tv /></HashRouter>);
