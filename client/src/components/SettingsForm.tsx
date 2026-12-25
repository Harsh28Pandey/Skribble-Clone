import { Check, Globe, Lock } from 'lucide-react';
import { RoomSettings, WordCategory, WordLanguage, WordMode } from '../types';

const LANGUAGE_OPTIONS: Array<{ value: WordLanguage; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'hi', label: 'Hindi (Hinglish)' },
];

const CATEGORY_OPTIONS: Array<{ value: WordCategory; label: string }> = [
  { value: 'animals', label: 'Animals' },
  { value: 'objects', label: 'Objects' },
  { value: 'actions', label: 'Actions' },
  { value: 'food', label: 'Food' },
  { value: 'places', label: 'Places' },
  { value: 'professions', label: 'Professions' },
  { value: 'sports', label: 'Sports' },
];

interface SettingsFormProps {
  settings: RoomSettings;
  disabled?: boolean;
  onChange: (next: RoomSettings) => void;
}

export function SettingsForm({
  settings,
  disabled = false,
  onChange,
}: SettingsFormProps) {
  const updateField = <K extends keyof RoomSettings>(
    key: K,
    value: RoomSettings[K],
  ) => {
    if (disabled) return;
    onChange({ ...settings, [key]: value });
  };

  const toggleCategory = (cat: WordCategory) => {
    if (disabled) return;
    const exists = settings.categories.includes(cat);
    if (exists && settings.categories.length <= 1) return;
    const next = exists
      ? settings.categories.filter((c) => c !== cat)
      : [...settings.categories, cat];
    updateField('categories', next);
  };

  const customWordCount = settings.customWords
    .split(',')
    .filter((word) => word.trim()).length;

  return (
    <div className={`settings-form ${disabled ? 'settings-disabled' : ''}`}>
      <div className="setting-row">
        <label htmlFor="setting-maxPlayers">
          <span>Max Players</span>
          <span className="setting-value-pill">{settings.maxPlayers}</span>
        </label>
        <input
          id="setting-maxPlayers"
          type="range"
          min={2}
          max={20}
          value={settings.maxPlayers}
          disabled={disabled}
          onChange={(e) => updateField('maxPlayers', Number(e.target.value))}
        />
      </div>

      <div className="setting-row">
        <label htmlFor="setting-rounds">
          <span>Rounds</span>
          <span className="setting-value-pill">{settings.rounds}</span>
        </label>
        <input
          id="setting-rounds"
          type="range"
          min={2}
          max={10}
          value={settings.rounds}
          disabled={disabled}
          onChange={(e) => updateField('rounds', Number(e.target.value))}
        />
      </div>

      <div className="setting-row">
        <label htmlFor="setting-drawTime">
          <span>Draw Time</span>
          <span className="setting-value-pill">{settings.drawTime}s</span>
        </label>
        <input
          id="setting-drawTime"
          type="range"
          min={15}
          max={240}
          step={5}
          value={settings.drawTime}
          disabled={disabled}
          onChange={(e) => updateField('drawTime', Number(e.target.value))}
        />
      </div>

      <div className="setting-row-grid">
        <div className="setting-field">
          <label htmlFor="setting-wordCount">Word Choices</label>
          <select
            id="setting-wordCount"
            value={settings.wordCount}
            disabled={disabled}
            onChange={(e) => updateField('wordCount', Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'word' : 'words'}
              </option>
            ))}
          </select>
        </div>

        <div className="setting-field">
          <label htmlFor="setting-hints">Hints</label>
          <select
            id="setting-hints"
            value={settings.hints}
            disabled={disabled}
            onChange={(e) => updateField('hints', Number(e.target.value))}
          >
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Disabled' : `${n} ${n === 1 ? 'hint' : 'hints'}`}
              </option>
            ))}
          </select>
        </div>

        <div className="setting-field">
          <label htmlFor="setting-wordMode">Word Mode</label>
          <select
            id="setting-wordMode"
            value={settings.wordMode}
            disabled={disabled}
            onChange={(e) =>
              updateField('wordMode', e.target.value as WordMode)
            }
          >
            <option value="normal">Normal</option>
            <option value="hidden">Hidden</option>
            <option value="combination">Combination</option>
          </select>
        </div>

        <div className="setting-field">
          <label htmlFor="setting-language">Language</label>
          <select
            id="setting-language"
            value={settings.language}
            disabled={disabled}
            onChange={(e) =>
              updateField('language', e.target.value as WordLanguage)
            }
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="setting-field setting-toggle-field">
        <label htmlFor="setting-private">Room Visibility</label>
        <button
          id="setting-private"
          type="button"
          disabled={disabled}
          className={`toggle-pill ${settings.isPrivate ? 'private' : 'public'}`}
          onClick={() => updateField('isPrivate', !settings.isPrivate)}
        >
          {settings.isPrivate ? (
            <>
              <Lock size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Private Room (Invite Only)</span>
            </>
          ) : (
            <>
              <Globe size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Public Room (Listed in Browser)</span>
            </>
          )}
        </button>
      </div>

      <div className="setting-field">
        <label>Word Categories</label>
        <div className="category-chips">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = settings.categories.includes(cat.value);
            return (
              <button
                key={cat.value}
                type="button"
                disabled={disabled}
                className={`category-chip ${active ? 'active' : ''}`}
                onClick={() => toggleCategory(cat.value)}
              >
                {active && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="setting-field">
        <label htmlFor="setting-customWords">
          <span>Custom Words (comma-separated, optional)</span>
          {customWordCount > 0 && (
            <span className="word-count">
              {customWordCount} {customWordCount === 1 ? 'word' : 'words'} added
            </span>
          )}
        </label>
        <textarea
          id="setting-customWords"
          rows={2}
          maxLength={2000}
          placeholder="e.g. cybertruck, espresso, bonsai"
          value={settings.customWords}
          disabled={disabled}
          onChange={(e) => updateField('customWords', e.target.value)}
        />
      </div>
    </div>
  );
}
