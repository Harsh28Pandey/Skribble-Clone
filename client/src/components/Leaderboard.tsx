import { GameOverPayload } from '../types';

interface LeaderboardProps {
  data: GameOverPayload;
  isHost: boolean;
  onBackToLobby: () => void;
  onLeave: () => void;
}

export function Leaderboard({
  data,
  isHost,
  onBackToLobby,
  onLeave,
}: LeaderboardProps) {
  const podium = data.leaderboard.slice(0, 3);
  const isTie = data.winners.length > 1;

  return (
    <div className="leaderboard-page">
      <div className="card leaderboard-card">
        <div className="trophy-banner">🏆</div>
        <h2>Game Over!</h2>
        {data.winners.length > 0 && (
          <p className="winner-announcement">
            {isTie
              ? `It's a tie between ${data.winners.map((w) => w.name).join(' & ')}!`
              : `${data.winners[0].name} wins with ${data.winners[0].score} points!`}
          </p>
        )}

        <div className="podium-grid">
          {podium.map((entry) => (
            <div
              key={entry.id}
              className={`podium-slot rank-${entry.rank}`}
            >
              <div className="podium-medal">
                {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : '🥉'}
              </div>
              <div
                className="podium-avatar"
                style={{ backgroundColor: entry.avatar.color }}
              >
                {entry.avatar.emoji}
              </div>
              <div className="podium-name">{entry.name}</div>
              <div className="podium-score">{entry.score} pts</div>
            </div>
          ))}
        </div>

        <div className="full-leaderboard">
          {data.leaderboard.map((entry) => (
            <div key={entry.id} className="lb-row">
              <div className="lb-left">
                <span className="lb-rank">#{entry.rank}</span>
                <span
                  className="mini-avatar"
                  style={{ backgroundColor: entry.avatar.color }}
                >
                  {entry.avatar.emoji}
                </span>
                <span className="lb-name">{entry.name}</span>
              </div>
              <strong className="lb-score">{entry.score} pts</strong>
            </div>
          ))}
        </div>

        <div className="leaderboard-actions">
          {isHost ? (
            <button
              type="button"
              className="btn btn-success btn-lg"
              onClick={onBackToLobby}
            >
              🔄 Back to Lobby
            </button>
          ) : (
            <span className="muted">Waiting for host to return to lobby…</span>
          )}
          <button
            type="button"
            className="btn btn-danger-outline btn-lg"
            onClick={onLeave}
          >
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
}
