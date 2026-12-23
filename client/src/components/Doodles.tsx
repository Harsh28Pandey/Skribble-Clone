import { useState } from 'react';

const RULES = {
  'How to Play': [
    'Enter a nickname, then play public, create a private room, or join with a code.',
    'The host picks the settings and starts the game with at least 2 players.',
    'On your turn, choose a word and draw it. Do not write letters or the word.',
    'Everyone else types guesses in the chat before the timer ends.',
    'Faster correct guesses earn more points. The drawer earns points too.',
    'Hints reveal letters over time. Never share the answer in chat.',
    'Every player draws once per round. The highest score wins.',
  ],
  About: [
    'Skribble Clone is a free multiplayer drawing and guessing game to play live with friends.',
  ],
};

const ICONS = {
  game: 'M10 8h20c8 0 11 18 6 20s-8-6-10-6H14c-2 0-5 8-10 6S2 8 10 8ZM11 13v8M7 17h8M28 15h.1M32 19h.1',
  people:
    'M15 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM3 33c0-18 24-18 24 0ZM28 16a5 5 0 1 0 0-10M31 22c6 1 7 6 7 11h-7',
};

function Icon({ d }: { d: string }) {
  return (
    <svg className="nav-icon" viewBox="0 0 40 36" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Kid({ side, color }: { side: 'left' | 'right'; color: string }) {
  return (
    <svg
      className="doodle-kid"
      style={{ [side]: 8 }}
      viewBox="0 0 120 210"
      fill="none"
      stroke="#0b1650"
      strokeWidth="5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path
        d="M30 42C8 42 10 18 30 20C32 2 62 0 68 14C90 2 112 20 96 34C100 48 70 52 60 42C50 52 34 50 30 42Z"
        fill="#fff"
        strokeWidth="3"
      />
      <text x="45" y="37" fontSize="28" stroke="none" fill="#0b1650">
        {side === 'left' ? '🚀' : '💡'}
      </text>
      <circle cx="60" cy="85" r="30" fill="#fff" />
      <path d="M48 80v2M72 80v2M47 96q13 13 26 0" />
      {side === 'right' && <path d="M85 68q28-8 18 22t10 24" />}
      <path d="M45 118h30l10 48H35z" fill={color} />
      <path d="M45 125L15 105M75 125l30 20M48 166l-5 40M72 166l5 40" />
    </svg>
  );
}

export function Doodles() {
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState<keyof typeof RULES | null>(null);
  const open = (p: keyof typeof RULES) => {
    setPage(p);
    setMenu(false);
  };

  return (
    <>
      <header className="doodle-nav">
        <div className="doodle-logo">
          <i>✏️</i>
          <b>
            <span>Skribble</span> Clone
          </b>
        </div>
        <button
          type="button"
          className="menu-btn"
          aria-label="Menu"
          onClick={() => setMenu(!menu)}
        >
          ☰
        </button>
        <nav className={`doodle-links ${menu ? 'open' : ''}`}>
          <button type="button" onClick={() => open('How to Play')}>
            <Icon d={ICONS.game} /> How to Play
          </button>
          <button type="button" onClick={() => open('About')}>
            <Icon d={ICONS.people} /> About
          </button>
        </nav>
      </header>
      {page && (
        <div className="doodle-modal" onClick={() => setPage(null)}>
          <div className="card" onClick={(e) => e.stopPropagation()}>
            <h2>{page}</h2>
            <ul>
              {RULES[page].map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPage(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
      <span className="doodle-star left">★</span>
      <span className="doodle-star right">★</span>
      <Kid side="left" color="#3b8cff" />
      <Kid side="right" color="#c56cf0" />
      <svg
        className="doodle-wave"
        viewBox="0 0 1200 70"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 35Q150 5 300 35T600 35T900 35T1200 35V70H0Z"
          fill="#b8d8ff"
          stroke="#0a66f0"
          strokeWidth="4"
        />
        <path
          d="M0 45L90 10L40 52L150 22M1050 50L1140 14L1100 55L1200 20"
          fill="none"
          stroke="#0a66f0"
          strokeWidth="6"
        />
      </svg>
    </>
  );
}
