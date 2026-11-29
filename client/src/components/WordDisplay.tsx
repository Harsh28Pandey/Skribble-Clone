import { GamePhase, WordMode } from '../types';

interface WordDisplayProps {
  phase: GamePhase;
  isDrawer: boolean;
  hasGuessed: boolean;
  word: string;
  maskedWord: string;
  wordLength: number;
  wordMode: WordMode;
  drawerName: string;
}

export function WordDisplay({
  phase,
  isDrawer,
  hasGuessed,
  word,
  maskedWord,
  wordLength,
  wordMode,
  drawerName,
}: WordDisplayProps) {
  if (phase === 'choosing_word') {
    return (
      <div className="word-display">
        <span className="word-status-text">
          {isDrawer
            ? 'Choose a word to draw!'
            : `${drawerName} is choosing a word…`}
        </span>
      </div>
    );
  }

  if (phase === 'round_end') {
    return (
      <div className="word-display">
        <span className="word-label">The word was:</span>
        <span className="word-revealed">{word || maskedWord}</span>
      </div>
    );
  }

  if (isDrawer || hasGuessed) {
    return (
      <div className="word-display">
        <span className="word-label">
          {isDrawer ? 'Draw this:' : 'Guessed!'}
        </span>
        <span className="word-revealed">{word || maskedWord}</span>
      </div>
    );
  }

  if (wordMode === 'hidden') {
    return (
      <div className="word-display">
        <span className="word-blanks">?</span>
        {wordLength > 0 && <span className="word-len-badge">{wordLength} letters</span>}
      </div>
    );
  }

  const words = maskedWord.split(' ');

  return (
    <div className="word-display">
      <div className="word-blanks-groups">
        {words.map((segment, wIdx) => (
          <span key={wIdx} className="word-group">
            {Array.from(segment).map((ch, cIdx) => (
              <span
                key={cIdx}
                className={`word-char ${ch === '_' ? 'blank' : 'letter'}`}
              >
                {ch === '_' ? '\u00A0' : ch}
              </span>
            ))}
          </span>
        ))}
      </div>
      {wordLength > 0 && <span className="word-len-badge">{wordLength}</span>}
    </div>
  );
}
