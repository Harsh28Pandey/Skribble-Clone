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
    <div className="overlay-backdrop">
      <div className="modal-card word-choice-modal">
        <div className="modal-timer-pill">{timeLeft}s</div>
        <h3>Choose a Word to Draw</h3>
        <p className="muted">Pick quickly or one will be chosen automatically.</p>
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
