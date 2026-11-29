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
  const { roomId, phase, connected, reconnecting, wakingBackend, connectionError } =
    useGame();

  return (
    <div className="app-shell">
      {reconnecting && (
        <div className="connection-banner">Reconnecting to server…</div>
      )}
      {!connected && !reconnecting && (
        <div className="connection-banner">
          {wakingBackend
            ? 'Waking up backend server… this can take up to 30s on free hosting'
            : connectionError
            ? `Connecting to server… (${connectionError})`
            : 'Connecting to server…'}
        </div>
      )}
      <ToastContainer />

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
