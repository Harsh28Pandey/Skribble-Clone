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

function resolveAllowedOrigins(): string[] | boolean {
  const raw = process.env.CLIENT_ORIGIN;
  if (raw && raw.trim().length > 0) {
    if (raw.trim() === '*') return true;
    return raw
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean);
  }
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return ['http://localhost:5173'];
}

export function createAppServer() {
  const app = express();
  const server = http.createServer(app);
  const allowedOrigins = resolveAllowedOrigins();

  if (allowedOrigins !== false) {
    app.use(cors({ origin: allowedOrigins, credentials: true }));
  }
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const io = new Server(server, {
    cors:
      allowedOrigins === false
        ? undefined
        : {
            origin: allowedOrigins,
            methods: ['GET', 'POST'],
            credentials: true,
          },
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
  return getSharedInstance().app(req, res);
}