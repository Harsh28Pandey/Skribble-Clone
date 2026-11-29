import { io, Socket } from 'socket.io-client';

function normalizeServerOrigin(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const allowVercelBackend =
      import.meta.env.VITE_ALLOW_VERCEL_BACKEND === 'true';
    if (!allowVercelBackend && parsed.hostname.endsWith('.vercel.app')) {
      return '';
    }
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function resolveServerUrl(): string | undefined {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return import.meta.env.DEV ? 'http://localhost:3001' : undefined;
    }
    const envUrl = normalizeServerOrigin(import.meta.env.VITE_SERVER_URL);
    if (envUrl) {
      return envUrl;
    }
    if (host === 'skribble-clone-gilt.vercel.app' || host.endsWith('.vercel.app')) {
      return 'https://skribble-clone-lobi.vercel.app/';
    }
    return undefined;
  }
  return normalizeServerOrigin(import.meta.env.VITE_SERVER_URL) || undefined;
}

export const SERVER_URL = resolveServerUrl();

const options = {
  autoConnect: true,
  timeout: 45000,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  ...(import.meta.env.VITE_WS_ONLY === 'true'
    ? { transports: ['websocket'] }
    : {}),
};

export const socket: Socket = SERVER_URL
  ? io(SERVER_URL, options)
  : io(options);
