import { RoomSettings, WordCategory, WordLanguage } from './types';

export const PORT = Number(process.env.PORT) || 3001;

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const EMPTY_ROOM_TTL_MS = 60_000;
export const RECONNECT_GRACE_MS = 30_000;
export const WORD_CHOICE_TIME_S = 15;
export const ROUND_END_DELAY_MS = 5_000;

export const MAX_NAME_LENGTH = 20;
export const MAX_CHAT_LENGTH = 200;
export const MAX_CUSTOM_WORDS_LENGTH = 2000;
export const MAX_CUSTOM_WORD_LENGTH = 40;

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
export const MIN_BRUSH_SIZE = 2;
export const MAX_BRUSH_SIZE = 48;

export const DRAW_RATE_LIMIT = {
  capacity: 120,
  refillPerSec: 90,
};

export const CHAT_RATE_LIMIT = {
  capacity: 6,
  refillPerSec: 2,
};

export const SETTINGS_LIMITS = {
  maxPlayers: { min: 2, max: 20, default: 8 },
  rounds: { min: 2, max: 10, default: 3 },
  drawTime: { min: 15, max: 240, default: 80 },
  wordCount: { min: 1, max: 5, default: 3 },
  hints: { min: 0, max: 5, default: 2 },
} as const;

export const ALL_WORD_LANGUAGES: WordLanguage[] = ['en', 'es', 'fr', 'de', 'hi'];

export const ALL_WORD_CATEGORIES: WordCategory[] = [
  'animals',
  'objects',
  'actions',
  'food',
  'places',
  'professions',
  'sports',
];

export const DEFAULT_SETTINGS: RoomSettings = {
  maxPlayers: SETTINGS_LIMITS.maxPlayers.default,
  rounds: SETTINGS_LIMITS.rounds.default,
  drawTime: SETTINGS_LIMITS.drawTime.default,
  wordCount: SETTINGS_LIMITS.wordCount.default,
  hints: SETTINGS_LIMITS.hints.default,
  wordMode: 'normal',
  language: 'en',
  categories: [...ALL_WORD_CATEGORIES],
  isPrivate: true,
  customWords: '',
};

export const DEFAULT_AVATARS = [
  { emoji: '🦊', color: '#FF7043' },
  { emoji: '🐼', color: '#42A5F5' },
  { emoji: '🐸', color: '#66BB6A' },
  { emoji: '🦁', color: '#FFA726' },
  { emoji: '🐙', color: '#AB47BC' },
  { emoji: '🐧', color: '#26C6DA' },
  { emoji: '🦄', color: '#EC407A' },
  { emoji: '🐝', color: '#FFCA28' },
  { emoji: '🐢', color: '#26A69A' },
  { emoji: '🦉', color: '#8D6E63' },
  { emoji: '🐳', color: '#5C6BC0' },
  { emoji: '🦖', color: '#9CCC65' },
];
