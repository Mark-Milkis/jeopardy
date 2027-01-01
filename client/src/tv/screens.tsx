import { fitCategory, MediaItem, stripLayout } from '../components/jeopardy/board';
import { BoostMark } from '../components/jeopardy/boosts';
import { usd } from '../utils/game';

type Board = typeof import('../components/jeopardy/board');
type Props<K extends keyof Board> = Parameters<Board[K]>[0];

export function TvFrame({ children }: Props<'TvFrame'>) {
  return <div className="frame">{children}</div>;
}

export function BoardGrid({ categories, reserve = 0 }: Props<'BoardGrid'>) {
  const rows = Math.max(1, ...categories.map(c => c.clues.length));
  const cols = categories.length;
  const rowHeight = (100 - reserve - 0.7 * (rows + 2)) / (rows + 1.3);
  const width = (100 * 16 / 9 - 0.7 * (cols + 1)) / cols;
  const head = rowHeight * 1.3;
  return (
    <div className="board">
      {categories.map(c => (
        <div className="column" key={c.id}>
          <div className="category" style={{ fontSize: `${head * fitCategory(c.title, width / head) / 100}vh` }}>
            <span>{c.title}</span>
          </div>
          {Array.from({ length: rows }, (_, i) => {
            const clue = c.clues[i];
            return !clue || clue.done ? <div key={i} className="spent" /> : (
              <div key={i} className="value" style={{ fontSize: `${Math.min(rowHeight * 0.46, width * 0.3)}vh` }}>
                ${clue.value}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function ControlBar({ name }: Props<'ControlBar'>) {
  return <div className="control"><strong>In control</strong><span>{name}</span></div>;
}

export function ScoreStrip({ players, answeringId, controlId, attemptedIds = [] }: Props<'ScoreStrip'>) {
  const { shown, rows, perRow, height } = stripLayout(players.length);
  const overflow = players.length > shown;
  const list = players.slice(0, overflow ? shown - 1 : shown);
  const stacked = rows === 1;
  const tileHeight = height / rows - 0.7;
  const width = (100 * 16 / 9 - 0.7) / Math.max(1, perRow) - 0.7;
  const style = { width: `${100 / perRow}%`, height: `${100 / rows}%`,
    fontSize: `${Math.min(tileHeight * (stacked ? 0.21 : 0.3), width * 0.08)}vh` };
  return (
    <ul className={stacked ? 'scores stacked' : 'scores'} aria-label="Scores" style={{ height: `${height}vh` }}>
      {list.map(p => (
        <li key={p.id} style={style} className={p.id === answeringId ? 'answering' : p.id === controlId ? 'picking' : ''}>
          <div style={{ opacity: attemptedIds.includes(p.id) ? 0.55 : 1 }}>
            <span>{p.boosts && <BoostMark />} {p.name}</span>
            <b className={p.score < 0 ? 'negative' : ''} style={{ fontSize: `${Math.min(tileHeight * 0.4, width * (stacked ? 0.17 : 0.14))}vh` }}>
              {usd(p.score)}
            </b>
          </div>
        </li>
      ))}
      {overflow && <li style={style}><div>+{players.length - list.length} more</div></li>}
    </ul>
  );
}

export function ClueScreen({ category, label, text = '', media, answering }: Props<'ClueScreen'>) {
  const size = media?.length ? (text.length <= 110 ? 5.6 : 4.6)
    : text.length <= 60 ? 8.2 : text.length <= 110 ? 7 : text.length <= 170 ? 6 : 5;
  return (
    <div className="screen clue">
      <header><span>{category}</span><strong>{label}</strong></header>
      <div className="question">
        <p style={{ fontSize: `${size}vh` }}>{text}</p>
        {!!media?.length && <div className="attachments">
          {media.map(url => <MediaItem key={url} url={url} />)}
        </div>}
      </div>
      {answering && <footer><span>{answering}</span> answering</footer>}
    </div>
  );
}

export function DailyDoubleScreen({ caption }: Props<'DailyDoubleScreen'>) {
  return (
    <div className="screen double">
      <svg aria-hidden="true" viewBox="-1 -1 2 2">
        {Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15})`} d="M0 0L0 -2L.263 -2Z" />)}
      </svg>
      <h2>Daily<br />Double</h2>
      {caption && <p>{caption}</p>}
    </div>
  );
}

export function RoundBreakScreen({ title, next }: Props<'RoundBreakScreen'>) {
  return <div className="screen"><h2>{title}</h2><p>{next}</p></div>;
}

export function FinalCategoryScreen({ category, note }: Props<'FinalCategoryScreen'>) {
  return <div className="screen final"><p>Final Jeopardy</p><h2>{category}</h2><strong>{note}</strong></div>;
}

export function FinalRevealScreen({ name, answer, wager, verdict, total }: Props<'FinalRevealScreen'>) {
  return (
    <div className={`screen reveal ${verdict || ''}`}>
      <strong>{name}</strong>
      <p>{answer ?? 'No response'}</p>
      <div>Wager <b>{usd(wager)}</b></div>
      {verdict && total !== undefined && <div><em>{verdict}</em> Total <b>{usd(total)}</b></div>}
    </div>
  );
}

export function StandingsScreen({ title, subtitle, players, flag }: Props<'StandingsScreen'>) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const cards = ranked.length <= 5;
  const cols = ranked.length > 16 ? 3 : 2;
  const rows = Math.ceil(ranked.length / cols);
  return (
    <div className="screen standings">
      <h2>{title}</h2>
      {!cards && subtitle && <p>{subtitle}</p>}
      <ol className={cards ? 'cards' : 'ranked'}>
        {ranked.map(p => {
          const leader = p.score === ranked[0].score;
          const badge = leader && <strong>{flag}</strong>;
          return (
            <li key={p.id} className={leader ? 'leader' : ''} style={cards ? undefined :
              { width: `${100 / cols}%`, height: `${100 / rows}%`, fontSize: `${Math.min(4.6, 22 / rows)}vh` }}>
              <div>
                {cards ? badge : <b>{ranked.filter(q => q.score > p.score).length + 1}</b>}
                <span>{p.boosts && <BoostMark />} {p.name}</span>
                <div><b className={p.score < 0 ? 'negative' : ''}>{usd(p.score)}</b>{!cards && badge}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
