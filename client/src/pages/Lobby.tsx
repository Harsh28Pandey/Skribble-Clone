import {
  Brush,
  Check,
  Eye,
  Globe,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Play,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { ChatBox } from '../components/ChatBox';
import { PlayerList } from '../components/PlayerList';
import { SettingsForm } from '../components/SettingsForm';
import { useGame } from '../context/GameContext';

export function Lobby() {
  const {
    roomId,
    playerId,
    hostId,
    players,
    settings,
    messages,
    toggleReady,
    toggleSpectator,
    updateSettings,
    startGame,
    kickPlayer,
    reportPlayer,
    reportedPlayerIds,
    leaveRoom,
    sendChat,
    addToast,
  } = useGame();

  const [copied, setCopied] = useState(false);

  const isHost = playerId === hostId;
  const me = players.find((p) => p.id === playerId);
  const activePlayers = players.filter((p) => p.connected && !p.isSpectator);
  const allNonHostReady = activePlayers
    .filter((p) => !p.isHost)
    .every((p) => p.isReady);
  const canStart = isHost && activePlayers.length >= 2 && allNonHostReady;

  const inviteUrl = `${window.location.origin}/room/${roomId}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      addToast('Invite link copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast(`Share this link: ${inviteUrl}`, 'info');
    }
  };

  let startHint = '';
  if (activePlayers.length < 2) {
    startHint = 'Need at least 2 active players to start.';
  } else if (!allNonHostReady) {
    startHint = 'Waiting for all players to mark Ready.';
  }

  return (
    <main className="lobby-page">
      <header className="lobby-topbar card">
        <div className="lobby-title-group">
          <div className="lobby-thumb-chip">
            <img
              src={
                settings.isPrivate
                  ? '/images/mode-private-lounge.jpg'
                  : '/images/mode-public-arena.jpg'
              }
              alt={settings.isPrivate ? 'Private game lounge' : 'Public game arena'}
            />
          </div>
          <div>
            <h2>Room Lobby</h2>
            <div className="room-code-display">
              <span>Code:</span>
              <strong>{roomId}</strong>
              <span className="pill-visibility">
                {settings.isPrivate ? (
                  <>
                    <Lock size={12} strokeWidth={2.2} aria-hidden="true" />
                    <span>Private</span>
                  </>
                ) : (
                  <>
                    <Globe size={12} strokeWidth={2.2} aria-hidden="true" />
                    <span>Public</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="lobby-top-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCopyInvite}
          >
            {copied ? (
              <>
                <Check size={16} strokeWidth={2.3} aria-hidden="true" />
                <span>Copied Link!</span>
              </>
            ) : (
              <>
                <Link2 size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Copy Invite Link</span>
              </>
            )}
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={leaveRoom}
          >
            <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
            <span>Leave Room</span>
          </button>
        </div>
      </header>

      <div className="lobby-grid">
        <section className="card lobby-players-card">
          <div className="card-header-row">
            <h3>
              <Users size={17} strokeWidth={2.1} aria-hidden="true" />
              <span>
                Players ({players.length}/{settings.maxPlayers})
              </span>
            </h3>
            {me && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={toggleSpectator}
              >
                {me.isSpectator ? (
                  <>
                    <Brush size={14} strokeWidth={2.1} aria-hidden="true" />
                    <span>Switch to Player</span>
                  </>
                ) : (
                  <>
                    <Eye size={14} strokeWidth={2.1} aria-hidden="true" />
                    <span>Spectate</span>
                  </>
                )}
              </button>
            )}
          </div>

          <PlayerList
            players={players}
            currentPlayerId={playerId}
            hostId={hostId}
            drawerId={null}
            inGame={false}
            reportedIds={reportedPlayerIds}
            onKick={kickPlayer}
            onReport={reportPlayer}
          />

          <div className="lobby-bottom-controls">
            {!isHost && me && !me.isSpectator && (
              <button
                type="button"
                className={`btn btn-lg ${me.isReady ? 'btn-warning' : 'btn-success'}`}
                onClick={toggleReady}
              >
                {me.isReady ? (
                  <span>Cancel Ready</span>
                ) : (
                  <>
                    <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                    <span>Ready Up</span>
                  </>
                )}
              </button>
            )}

            {isHost && (
              <div className="host-start-wrap">
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  disabled={!canStart}
                  onClick={startGame}
                >
                  <Play size={17} strokeWidth={2.3} aria-hidden="true" />
                  <span>Start Game</span>
                </button>
                {startHint && <p className="start-hint">{startHint}</p>}
              </div>
            )}
          </div>
        </section>

        <section className="card lobby-settings-card">
          <div className="card-header-row">
            <h3>
              <SlidersHorizontal size={17} strokeWidth={2.1} aria-hidden="true" />
              <span>Game Settings</span>
            </h3>
            <span className="muted-tag">
              {isHost ? 'You are the host' : 'Host controls settings'}
            </span>
          </div>

          <SettingsForm
            settings={settings}
            disabled={!isHost}
            onChange={updateSettings}
          />
        </section>

        <section className="card lobby-chat-card">
          <div className="card-header-row">
            <h3>
              <MessageSquare size={17} strokeWidth={2.1} aria-hidden="true" />
              <span>Lobby Chat</span>
            </h3>
          </div>
          <ChatBox
            messages={messages}
            disabled={false}
            placeholder="Chat while waiting…"
            emptyText="No messages yet. Say hello to the lobby."
            onSubmit={sendChat}
          />
        </section>
      </div>
    </main>
  );
}
