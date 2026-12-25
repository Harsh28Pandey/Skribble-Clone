import { Clock } from 'lucide-react';

interface WordChoiceModalProps {
  options: string[];
  timeLeft: number;
  onSelect: (word: string) => void;
}

export function WordChoiceModal({
  options,
  timeLeft,
  onSelect,
}: WordChoiceModalProps) {
  return (
    <div className="overlay-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card word-choice-modal">
        <div className="modal-timer-pill">
          <Clock size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>{timeLeft}s</span>
        </div>
        <h3>Choose a Word to Draw</h3>
        <p className="muted">Pick quickly or one will be selected automatically.</p>
        <div className="word-options-grid">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              className="btn btn-word-option"
              onClick={() => onSelect(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
