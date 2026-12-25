import { AlertCircle, CheckCircle2, Info, Loader2, WifiOff, X } from 'lucide-react';
import { Doodles } from './components/Doodles';
import { GameProvider, useGame } from './context/GameContext';
import { Game } from './pages/Game';
import { Home } from './pages/Home';
import { Lobby } from './pages/Lobby';

function ToastContainer() {
  const { toasts, dismissToast } = useGame();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const VariantIcon =
          toast.variant === 'error'
            ? AlertCircle
            : toast.variant === 'success'
              ? CheckCircle2
              : Info;
        const iconColor =
          toast.variant === 'error'
            ? 'var(--danger)'
            : toast.variant === 'success'
              ? 'var(--success)'
              : 'var(--accent-primary)';

        return (
          <div
            key={toast.id}
            className={`toast-item toast-${toast.variant}`}
            onClick={() => dismissToast(toast.id)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <VariantIcon size={17} style={{ color: iconColor, flexShrink: 0 }} aria-hidden="true" />
              <span>{toast.message}</span>
            </span>
            <span className="toast-close-btn" aria-label="Dismiss notification">
              <X size={15} strokeWidth={2.2} aria-hidden="true" />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function AppContent() {
  const { roomId, phase, connected, reconnecting, connectionError } = useGame();

  return (
    <>
      <Doodles />
      <div className="app-shell">
        {reconnecting && (
          <div className="connection-banner">
            <Loader2 size={15} className="spin-icon" aria-hidden="true" />
            <span>Reconnecting to server…</span>
          </div>
        )}
        {!connected && !reconnecting && (
          <div className="connection-banner">
            <WifiOff size={15} aria-hidden="true" />
            <span>
              {connectionError
                ? `Connecting to server… (${connectionError})`
                : 'Connecting to server…'}
            </span>
          </div>
        )}
        <ToastContainer />

        {!roomId && <Home />}
        {roomId && phase === 'lobby' && <Lobby />}
        {roomId && phase !== 'lobby' && <Game />}
      </div>
    </>
  );
}

export default function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}
