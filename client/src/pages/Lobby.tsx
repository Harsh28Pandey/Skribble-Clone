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
    <div className="lobby-page">
      <header className="lobby-topbar card">
        <div className="lobby-title-group">
          <span className="brand-icon-sm">🎨</span>
          <div>
            <h2>Room Lobby</h2>
            <div className="room-code-display">
              Code: <strong>{roomId}</strong>
              <span className="pill-visibility">
                {settings.isPrivate ? '🔒 Private' : '🌐 Public'}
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
            {copied ? '✓ Copied Link!' : '🔗 Copy Invite Link'}
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={leaveRoom}
          >
            Leave Room
          </button>
        </div>
      </header>

      <div className="lobby-grid">
        <section className="card lobby-players-card">
          <div className="card-header-row">
            <h3>
              Players ({players.length}/{settings.maxPlayers})
            </h3>
            {me && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={toggleSpectator}
              >
                {me.isSpectator ? '🎨 Switch to Player' : '👀 Spectate'}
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
                {me.isReady ? 'Cancel Ready' : '✓ Ready Up'}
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
                  🚀 Start Game
                </button>
                {startHint && <p className="start-hint">{startHint}</p>}
              </div>
            )}
          </div>
        </section>

        <section className="card lobby-settings-card">
          <div className="card-header-row">
            <h3>Game Settings</h3>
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
            <h3>Lobby Chat</h3>
          </div>
          <ChatBox
            messages={messages}
            disabled={false}
            placeholder="Chat while waiting…"
            emptyText="No messages yet. Say hi 👋"
            onSubmit={sendChat}
          />
        </section>
      </div>
    </div>
  );
}
