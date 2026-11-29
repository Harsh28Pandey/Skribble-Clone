import { PublicPlayer } from '../types';

interface PlayerListProps {
  players: PublicPlayer[];
  currentPlayerId: string | null;
  hostId: string;
  drawerId: string | null;
  inGame: boolean;
  showTurnDeltas?: boolean;
  reportedIds?: string[];
  onKick?: (playerId: string, ban?: boolean) => void;
  onVotekick?: (playerId: string) => void;
  onReport?: (playerId: string) => void;
}

export function PlayerList({
  players,
  currentPlayerId,
  hostId,
  drawerId,
  inGame,
  showTurnDeltas = false,
  reportedIds = [],
  onKick,
  onVotekick,
  onReport,
}: PlayerListProps) {
  const isLocalHost = currentPlayerId === hostId;
  const sorted = inGame
    ? [...players].sort((a, b) => b.score - a.score)
    : players;

  return (
    <div className="player-list">
      {sorted.map((player, index) => {
        const isMe = player.id === currentPlayerId;
        const isDrawer = player.id === drawerId;
        const isReported = reportedIds.includes(player.id);
        const rank = index + 1;

        return (
          <div
            key={player.id}
            className={[
              'player-card',
              isMe ? 'is-me' : '',
              isDrawer ? 'is-drawer' : '',
              player.hasGuessed ? 'has-guessed' : '',
              !player.connected ? 'is-disconnected' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {inGame && <span className="player-rank">#{rank}</span>}

            <div
              className="player-avatar"
              style={{ backgroundColor: player.avatar.color }}
            >
              <span>{player.avatar.emoji}</span>
            </div>

            <div className="player-meta">
              <div className="player-name-row">
                <span className="player-name">
                  {player.name}
                  {isMe && <span className="tag-you"> (You)</span>}
                </span>
                {player.isHost && (
                  <span className="badge-icon" title="Room Host">
                    👑
                  </span>
                )}
                {isDrawer && (
                  <span className="badge-icon drawer-pencil" title="Drawing">
                    ✏️
                  </span>
                )}
                {player.hasGuessed && (
                  <span className="badge-guessed" title="Guessed!">
                    ✓
                  </span>
                )}
              </div>

              <div className="player-sub-row">
                {inGame ? (
                  <span className="player-score">
                    {player.score} pts
                    {showTurnDeltas && player.scoreThisRound > 0 && (
                      <span className="score-delta">+{player.scoreThisRound}</span>
                    )}
                  </span>
                ) : (
                  <span
                    className={`ready-pill ${
                      player.isSpectator
                        ? 'spectator'
                        : player.isReady
                        ? 'ready'
                        : 'waiting'
                    }`}
                  >
                    {player.isSpectator
                      ? '👀 Spectator'
                      : player.isReady
                      ? '✓ Ready'
                      : 'Waiting'}
                  </span>
                )}

                {!player.connected && (
                  <span className="disconnect-pill">Reconnecting…</span>
                )}
              </div>
            </div>

            {!isMe && (
              <div className="player-actions">
                {isLocalHost && onKick && (
                  <>
                    <button
                      type="button"
                      className="btn-mini btn-warn"
                      title="Kick player"
                      onClick={() => onKick(player.id, false)}
                    >
                      Kick
                    </button>
                    <button
                      type="button"
                      className="btn-mini btn-danger"
                      title="Ban player"
                      onClick={() => onKick(player.id, true)}
                    >
                      Ban
                    </button>
                  </>
                )}
                {!isLocalHost && inGame && !player.isHost && onVotekick && (
                  <button
                    type="button"
                    className="btn-mini btn-ghost"
                    title="Vote to kick"
                    onClick={() => onVotekick(player.id)}
                  >
                    Vote
                  </button>
                )}
                {onReport && (
                  <button
                    type="button"
                    disabled={isReported}
                    className="btn-mini btn-report"
                    title={isReported ? 'Reported' : 'Report player'}
                    onClick={() => onReport(player.id)}
                  >
                    {isReported ? '✓' : '🚩'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
