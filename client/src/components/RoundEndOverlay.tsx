import { PublicPlayer, RoundEndPayload } from '../types';

interface RoundEndOverlayProps {
  data: RoundEndPayload;
  players: PublicPlayer[];
}

export function RoundEndOverlay({ data, players }: RoundEndOverlayProps) {
  const sorted = [...players].sort(
    (a, b) => (data.turnPoints[b.id] ?? 0) - (data.turnPoints[a.id] ?? 0)
  );
  const nextDrawerName = data.nextDrawer
    ? players.find((p) => p.id === data.nextDrawer)?.name
    : null;

  return (
    <div className="overlay-backdrop">
      <div className="modal-card round-end-modal">
        <div className="round-end-eyebrow">Turn Over</div>
        <h3>
          The word was <span className="highlight-word">{data.word}</span>
        </h3>

        <div className="round-end-scores">
          {sorted.map((player) => {
            const gained = data.turnPoints[player.id] ?? 0;
            return (
              <div key={player.id} className="round-end-row">
                <div className="round-end-player">
                  <span
                    className="mini-avatar"
                    style={{ backgroundColor: player.avatar.color }}
                  >
                    {player.avatar.emoji}
                  </span>
                  <span>{player.name}</span>
                </div>
                <span className={gained > 0 ? 'pts-plus' : 'pts-zero'}>
                  +{gained}
                </span>
              </div>
            );
          })}
        </div>

        <p className="muted">
          {nextDrawerName
            ? `Next up: ${nextDrawerName}`
            : 'Calculating final results…'}
        </p>
      </div>
    </div>
  );
}
