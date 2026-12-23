import { useEffect } from 'react';
import { Doodles } from './components/Doodles';
import { GameProvider, useGame } from './context/GameContext';
import { Game } from './pages/Game';
import { Home } from './pages/Home';
import { Lobby } from './pages/Lobby';

function ToastContainer() {
  const { toasts, dismissToast } = useGame();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-item toast-${toast.variant}`}
          onClick={() => dismissToast(toast.id)}
        >
          <span>{toast.message}</span>
          <span>✕</span>
        </div>
      ))}
    </div>
  );
}

function AppContent() {
  const { roomId, phase, connected, reconnecting, connectionError } = useGame();

  // Desktop: scale the 1870x842 design to the window so no page scrolls
  useEffect(() => {
    const fit = () => {
      const z = Math.min(window.innerWidth / 1870, window.innerHeight / 842);
      document.documentElement.style.setProperty('--z', String(z));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <div className="app-shell">
      {reconnecting && (
        <div className="connection-banner">Reconnecting to server…</div>
      )}
      {!connected && !reconnecting && (
        <div className="connection-banner">
          {connectionError
            ? `Connecting to server… (${connectionError})`
            : 'Connecting to server…'}
        </div>
      )}
      <ToastContainer />
      <Doodles />

      {!roomId && <Home />}
      {roomId && phase === 'lobby' && <Lobby />}
      {roomId && phase !== 'lobby' && <Game />}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}
