import {
  ALL_WORD_CATEGORIES,
  ALL_WORD_LANGUAGES,
  DEFAULT_AVATARS,
  DEFAULT_SETTINGS,
  MAX_CHAT_LENGTH,
  MAX_CUSTOM_WORDS_LENGTH,
  MAX_CUSTOM_WORD_LENGTH,
  MAX_NAME_LENGTH,
  SETTINGS_LIMITS,
} from '../config';
import { AvatarConfig, RoomSettings, WordCategory, WordLanguage, WordMode } from '../types';

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLength);
}

export function sanitizePlayerName(value: unknown): string {
  return sanitizeText(value, MAX_NAME_LENGTH);
}

export function sanitizeChatText(value: unknown): string {
  return sanitizeText(value, MAX_CHAT_LENGTH);
}

export function sanitizeAvatar(value: unknown): AvatarConfig {
  const fallback = DEFAULT_AVATARS[Math.floor(Math.random() * DEFAULT_AVATARS.length)];
  if (!value || typeof value !== 'object') {
    return { ...fallback };
  }
  const obj = value as Record<string, unknown>;
  const emoji = typeof obj.emoji === 'string' && obj.emoji.trim().length > 0
    ? Array.from(obj.emoji.trim()).slice(0, 2).join('')
    : fallback.emoji;
  const color = typeof obj.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.color)
    ? obj.color
    : fallback.color;
  return { emoji, color };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function parseCustomWords(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const cleaned = sanitizeText(part, MAX_CUSTOM_WORD_LENGTH);
    if (cleaned.length >= 2) {
      const lower = cleaned.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        result.push(cleaned);
      }
    }
  }
  return result;
}

export function sanitizeRoomSettings(
  input: unknown,
  base: RoomSettings = DEFAULT_SETTINGS
): RoomSettings {
  if (!input || typeof input !== 'object') {
    return { ...base };
  }
  const raw = input as Record<string, unknown>;
  const allowedModes: WordMode[] = ['normal', 'hidden', 'combination'];
  const wordMode = allowedModes.includes(raw.wordMode as WordMode)
    ? (raw.wordMode as WordMode)
    : base.wordMode;

  const language = ALL_WORD_LANGUAGES.includes(raw.language as WordLanguage)
    ? (raw.language as WordLanguage)
    : base.language;

  let categories = base.categories;
  if (Array.isArray(raw.categories)) {
    const valid = raw.categories.filter((c): c is WordCategory =>
      ALL_WORD_CATEGORIES.includes(c as WordCategory)
    );
    const deduped = Array.from(new Set(valid));
    if (deduped.length > 0) {
      categories = deduped;
    }
  }

  const customWordsRaw = typeof raw.customWords === 'string'
    ? raw.customWords.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, MAX_CUSTOM_WORDS_LENGTH)
    : base.customWords;

  return {
    maxPlayers: clampInt(
      raw.maxPlayers,
      SETTINGS_LIMITS.maxPlayers.min,
      SETTINGS_LIMITS.maxPlayers.max,
      base.maxPlayers
    ),
    rounds: clampInt(
      raw.rounds,
      SETTINGS_LIMITS.rounds.min,
      SETTINGS_LIMITS.rounds.max,
      base.rounds
    ),
    drawTime: clampInt(
      raw.drawTime,
      SETTINGS_LIMITS.drawTime.min,
      SETTINGS_LIMITS.drawTime.max,
      base.drawTime
    ),
    wordCount: clampInt(
      raw.wordCount,
      SETTINGS_LIMITS.wordCount.min,
      SETTINGS_LIMITS.wordCount.max,
      base.wordCount
    ),
    hints: clampInt(
      raw.hints,
      SETTINGS_LIMITS.hints.min,
      SETTINGS_LIMITS.hints.max,
      base.hints
    ),
    wordMode,
    language,
    categories,
    isPrivate: typeof raw.isPrivate === 'boolean' ? raw.isPrivate : base.isPrivate,
    customWords: customWordsRaw,
  };
}
