import { Check, Crown, Eye, Flag, Pencil } from 'lucide-react';
import { PublicPlayer } from '../types';
import { PlayerAvatar } from './PlayerAvatar';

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

            <PlayerAvatar avatar={player.avatar} size="sm" />

            <div className="player-meta">
              <div className="player-name-row">
                <span className="player-name">
                  {player.name}
                  {isMe && <span className="tag-you"> (You)</span>}
                </span>
                {player.isHost && (
                  <span
                    className="badge-role-icon is-host"
                    title="Room Host"
                    aria-label="Room Host"
                  >
                    <Crown size={12} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                )}
                {isDrawer && (
                  <span
                    className="badge-role-icon is-drawer"
                    title="Drawing"
                    aria-label="Currently drawing"
                  >
                    <Pencil size={12} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                )}
                {player.hasGuessed && (
                  <span
                    className="badge-guessed"
                    title="Guessed the word"
                    aria-label="Guessed the word"
                  >
                    <Check size={12} strokeWidth={2.6} aria-hidden="true" />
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
                    {player.isSpectator ? (
                      <>
                        <Eye size={11} strokeWidth={2.2} aria-hidden="true" />
                        <span>Spectator</span>
                      </>
                    ) : player.isReady ? (
                      <>
                        <Check size={11} strokeWidth={2.5} aria-hidden="true" />
                        <span>Ready</span>
                      </>
                    ) : (
                      <span>Waiting</span>
                    )}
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
                    aria-label={isReported ? 'Reported' : `Report ${player.name}`}
                    onClick={() => onReport(player.id)}
                  >
                    {isReported ? (
                      <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                    ) : (
                      <Flag size={12} strokeWidth={2.1} aria-hidden="true" />
                    )}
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
