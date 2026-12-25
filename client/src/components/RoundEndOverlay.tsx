import { PublicPlayer, RoundEndPayload } from '../types';
import { PlayerAvatar } from './PlayerAvatar';

interface RoundEndOverlayProps {
  data: RoundEndPayload;
  players: PublicPlayer[];
}

export function RoundEndOverlay({ data, players }: RoundEndOverlayProps) {
  const sorted = [...players].sort(
    (a, b) => (data.turnPoints[b.id] ?? 0) - (data.turnPoints[a.id] ?? 0),
  );
  const nextDrawerName = data.nextDrawer
    ? players.find((p) => p.id === data.nextDrawer)?.name
    : null;

  return (
    <div className="overlay-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card round-end-modal">
        <div className="round-end-eyebrow">Turn Complete</div>
        <h3>
          The word was <span className="highlight-word">{data.word}</span>
        </h3>

        <div className="round-end-scores">
          {sorted.map((player) => {
            const gained = data.turnPoints[player.id] ?? 0;
            return (
              <div key={player.id} className="round-end-row">
                <div className="round-end-player">
                  <PlayerAvatar avatar={player.avatar} size="xs" />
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
