import { io, Socket } from 'socket.io-client';

const rawUrl =
  typeof import.meta.env.VITE_SERVER_URL === 'string'
    ? import.meta.env.VITE_SERVER_URL.trim().replace(/\/+$/, '')
    : '';

const SERVER_URL =
  rawUrl || (import.meta.env.DEV ? 'http://localhost:3001' : undefined);

const options = {
  autoConnect: true,
  ...(import.meta.env.VITE_WS_ONLY === 'true'
    ? { transports: ['websocket'] }
    : {}),
};

export const socket: Socket = SERVER_URL
  ? io(SERVER_URL, options)
  : io(options);
