import { AvatarConfig } from '../types';

export const AVATAR_OPTIONS: AvatarConfig[] = [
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

const TOKEN_PREFIX = 'skribbl_token_';
const SESSION_TOKEN_PREFIX = 'skribbl_tab_token_';
const FINGERPRINT_KEY = 'skribbl_tab_fp';
const PROFILE_KEY = 'skribbl_profile';

export interface StoredProfile {
  name: string;
  avatar: AvatarConfig;
}

export function getTabFingerprint(): string {
  let fp = sessionStorage.getItem(FINGERPRINT_KEY);
  if (!fp) {
    fp =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(FINGERPRINT_KEY, fp);
  }
  return fp;
}

export function saveRoomToken(roomId: string, token: string): void {
  const code = roomId.toUpperCase();
  sessionStorage.setItem(`${SESSION_TOKEN_PREFIX}${code}`, token);
  localStorage.setItem(`${TOKEN_PREFIX}${code}`, token);
}

export function getRoomToken(roomId: string): string | null {
  const code = roomId.toUpperCase();
  return (
    sessionStorage.getItem(`${SESSION_TOKEN_PREFIX}${code}`) ||
    localStorage.getItem(`${TOKEN_PREFIX}${code}`)
  );
}

export function clearRoomToken(roomId: string): void {
  const code = roomId.toUpperCase();
  sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${code}`);
  if (localStorage.getItem(`${TOKEN_PREFIX}${code}`)) {
    localStorage.removeItem(`${TOKEN_PREFIX}${code}`);
  }
}

export function saveProfile(name: string, avatar: AvatarConfig): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, avatar }));
}

export function loadProfile(): StoredProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredProfile>;
      if (parsed.avatar && parsed.avatar.emoji && parsed.avatar.color) {
        return {
          name: typeof parsed.name === 'string' ? parsed.name : '',
          avatar: parsed.avatar,
        };
      }
    }
  } catch {
  }
  const randomAvatar =
    AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)];
  return { name: '', avatar: randomAvatar };
}

export function parseRoomCodeFromPath(pathname = window.location.pathname): string | null {
  const match = pathname.match(/^\/room\/([A-Za-z0-9_-]{1,20})\/?$/);
  return match ? match[1].toUpperCase() : null;
}
