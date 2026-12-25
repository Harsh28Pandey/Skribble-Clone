import { Award, LogOut, Medal, RotateCcw, Trophy } from 'lucide-react';
import { GameOverPayload } from '../types';
import { PlayerAvatar } from './PlayerAvatar';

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
        <div className="leaderboard-hero">
          <img
            src="/images/victory-podium.jpg"
            alt="Championship gaming podium and trophy"
          />
          <div className="leaderboard-hero-overlay">
            <span className="trophy-pill">
              <Trophy size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Match Complete</span>
            </span>
            <h2>Final Standings</h2>
          </div>
        </div>

        <div className="leaderboard-body">
          {data.winners.length > 0 && (
            <p className="winner-announcement">
              {isTie
                ? `It's a tie between ${data.winners.map((w) => w.name).join(' & ')}!`
                : `${data.winners[0].name} wins with ${data.winners[0].score} points!`}
            </p>
          )}

          <div className="podium-grid">
            {podium.map((entry) => {
              const RankIcon = entry.rank === 1 ? Trophy : entry.rank === 2 ? Medal : Award;
              const rankLabel =
                entry.rank === 1 ? '1st Place' : entry.rank === 2 ? '2nd Place' : '3rd Place';

              return (
                <div
                  key={entry.id}
                  className={`podium-slot rank-${entry.rank}`}
                >
                  <div className="podium-medal">
                    <RankIcon size={14} strokeWidth={2.2} aria-hidden="true" />
                    <span>{rankLabel}</span>
                  </div>
                  <PlayerAvatar avatar={entry.avatar} size="md" />
                  <div className="podium-name">{entry.name}</div>
                  <div className="podium-score">{entry.score} pts</div>
                </div>
              );
            })}
          </div>

          <div className="full-leaderboard">
            {data.leaderboard.map((entry) => (
              <div key={entry.id} className="lb-row">
                <div className="lb-left">
                  <span className="lb-rank">#{entry.rank}</span>
                  <PlayerAvatar avatar={entry.avatar} size="xs" />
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
                <RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />
                <span>Back to Lobby</span>
              </button>
            ) : (
              <span className="muted">Waiting for host to return to lobby…</span>
            )}
            <button
              type="button"
              className="btn btn-danger-outline btn-lg"
              onClick={onLeave}
            >
              <LogOut size={17} strokeWidth={2.2} aria-hidden="true" />
              <span>Leave Room</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
