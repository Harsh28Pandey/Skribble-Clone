import { BookOpen, Info, Menu, Palette, X } from 'lucide-react';
import { useState } from 'react';
import { useGame } from '../context/GameContext';

const RULES = {
  'How to Play': [
    'Enter a nickname and select your player emblem, then play public, create a private room, or join with a code.',
    'The host configures rounds, draw time, and word packs, and starts the match with at least 2 active players.',
    'On your turn, pick a secret word within 15 seconds and sketch it on the canvas without writing letters or words.',
    'Other players submit guesses in chat before the timer expires to score speed points.',
    'Faster correct guesses earn higher point bonuses, and the drawer earns points as players solve the sketch.',
    'Hints gradually reveal letters over the round. Avoid sharing the secret word in chat after guessing.',
    'Every active player draws once per round. The highest cumulative score claims the trophy.',
  ],
  About: [
    'Skribble Clone is a real-time multiplayer drawing and guessing arena built for fast matches with friends and public lobbies.',
  ],
};

export function Doodles() {
  const { connected, reconnecting } = useGame();
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState<keyof typeof RULES | null>(null);

  const open = (p: keyof typeof RULES) => {
    setPage(p);
    setMenu(false);
  };

  return (
    <>
      <header className="site-nav">
        <div className="site-nav-inner">
          <div className="site-brand">
            <div className="brand-mark" aria-hidden="true">
              <Palette size={20} strokeWidth={2.2} />
            </div>
            <div className="brand-text-group">
              <span className="brand-title">
                Skribble <span>Clone</span>
              </span>
              <span className="brand-pill">Live Arena</span>
            </div>
          </div>

          <div className="nav-right">
            <span
              className={`nav-status-pill ${connected ? 'is-online' : ''}`}
              title={connected ? 'Server connected' : 'Connecting to game server'}
            >
              <span className="status-dot" aria-hidden="true" />
              <span>
                {connected ? 'Server Online' : reconnecting ? 'Reconnecting' : 'Connecting'}
              </span>
            </span>

            <button
              type="button"
              className="nav-menu-btn"
              aria-label={menu ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menu}
              onClick={() => setMenu((prev) => !prev)}
            >
              {menu ? <X size={19} /> : <Menu size={19} />}
            </button>

            <nav className={`nav-links ${menu ? 'open' : ''}`} aria-label="Primary">
              <button
                type="button"
                className={`nav-link-btn ${page === 'How to Play' ? 'is-active' : ''}`}
                onClick={() => open('How to Play')}
              >
                <BookOpen size={16} strokeWidth={2.1} aria-hidden="true" />
                <span>How to Play</span>
              </button>
              <button
                type="button"
                className={`nav-link-btn ${page === 'About' ? 'is-active' : ''}`}
                onClick={() => open('About')}
              >
                <Info size={16} strokeWidth={2.1} aria-hidden="true" />
                <span>About</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {page && (
        <div
          className="info-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="info-modal-title"
          onClick={() => setPage(null)}
        >
          <div className="info-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="info-modal-banner">
              <img
                src={page === 'How to Play' ? '/images/hero-arena.jpg' : '/images/mode-private-lounge.jpg'}
                alt={page === 'How to Play' ? 'Digital drawing tablet and gaming arena studio' : 'Multiplayer creative gaming lounge'}
              />
              <button
                type="button"
                className="info-modal-close"
                aria-label="Close dialog"
                onClick={() => setPage(null)}
              >
                <X size={17} strokeWidth={2.2} />
              </button>
              <div className="info-modal-banner-overlay">
                <h2 id="info-modal-title">{page}</h2>
              </div>
            </div>

            <div className="info-modal-body">
              <ul className="rules-list">
                {RULES[page].map((item, idx) => (
                  <li key={item}>
                    <span className="rule-step-num">{idx + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {page === 'About' && (
                <div className="about-feature-grid">
                  <div className="about-feature-item">
                    <strong>60fps Synced Canvas</strong>
                    <span>Low-latency pointer drawing with flood fill, undo, and round replays.</span>
                  </div>
                  <div className="about-feature-item">
                    <strong>Flexible Room Rules</strong>
                    <span>Up to 20 players, 5 languages, 3 word modes, and custom word lists.</span>
                  </div>
                </div>
              )}

              <div className="info-modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPage(null)}
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
