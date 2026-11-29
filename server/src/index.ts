import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { PORT } from './config';
import { MessageHandler } from './handlers/MessageHandler';
import { RoomManager } from './models/RoomManager';
import { HintService } from './services/HintService';
import { ScoreService } from './services/ScoreService';
import { WordService } from './services/WordService';

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const clean = origin.trim().replace(/\/+$/, '');
  const raw = process.env.CLIENT_ORIGIN;

  if (raw && raw.trim().length > 0) {
    if (raw.trim() === '*') return true;
    const configured = raw
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    if (configured.includes(clean)) return true;
  }

  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clean)) {
    return true;
  }

  if (
    clean === 'https://skribble-clone-gilt.vercel.app' ||
    clean === 'https://skribble-clone-lobi.vercel.app' ||
    clean === 'https://skribble-clone-fqcu.onrender.com' ||
    /^https:\/\/skribble-clone(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(clean)
  ) {
    return true;
  }

  return false;
}

export function createAppServer() {
  const app = express();
  const server = http.createServer(app);

  const corsOriginHandler = (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    callback(null, isOriginAllowed(origin));
  };

  app.use(cors({ origin: corsOriginHandler, credentials: true }));
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.send('Skribbl server is running');
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const io = new Server(server, {
    cors: {
      origin: corsOriginHandler,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 30000,
  });

  const roomManager = new RoomManager(io);
  const wordService = new WordService();
  const scoreService = new ScoreService();
  const hintService = new HintService();
  const messageHandler = new MessageHandler(
    io,
    roomManager,
    wordService,
    scoreService,
    hintService
  );

  io.on('connection', (socket) => {
    messageHandler.register(socket);
  });

  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return { app, server, io, roomManager };
}

let sharedInstance: ReturnType<typeof createAppServer> | null = null;

function getSharedInstance() {
  if (!sharedInstance) {
    sharedInstance = createAppServer();
  }
  return sharedInstance;
}

if (require.main === module) {
  const { server } = getSharedInstance();
  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

export default function handler(req: express.Request, res: express.Response) {
  return getSharedInstance().server.emit('request', req, res);
}
