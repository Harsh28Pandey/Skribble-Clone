import { Server, Socket } from 'socket.io';
import { CHAT_RATE_LIMIT, DRAW_RATE_LIMIT } from '../config';
import { Game } from '../models/Game';
import { Player } from '../models/Player';
import { Room } from '../models/Room';
import { RoomManager } from '../models/RoomManager';
import { HintService } from '../services/HintService';
import { ScoreService } from '../services/ScoreService';
import { WordService } from '../services/WordService';
import { DrawTool, Point } from '../types';
import { SocketRateLimiter } from '../utils/rateLimiter';
import {
  sanitizeAvatar,
  sanitizeChatText,
  sanitizePlayerName,
  sanitizeRoomSettings,
} from '../utils/sanitize';

export class MessageHandler {
  private readonly io: Server;
  private readonly roomManager: RoomManager;
  private readonly wordService: WordService;
  private readonly scoreService: ScoreService;
  private readonly hintService: HintService;
  private readonly drawLimiter: SocketRateLimiter;
  private readonly chatLimiter: SocketRateLimiter;
  private readonly socketFingerprints: Map<string, string>;
  private readonly playerFingerprints: Map<string, string>;

  constructor(
    io: Server,
    roomManager: RoomManager,
    wordService: WordService,
    scoreService: ScoreService,
    hintService: HintService
  ) {
    this.io = io;
    this.roomManager = roomManager;
    this.wordService = wordService;
    this.scoreService = scoreService;
    this.hintService = hintService;
    this.drawLimiter = new SocketRateLimiter(
      DRAW_RATE_LIMIT.capacity,
      DRAW_RATE_LIMIT.refillPerSec
    );
    this.chatLimiter = new SocketRateLimiter(
      CHAT_RATE_LIMIT.capacity,
      CHAT_RATE_LIMIT.refillPerSec
    );
    this.socketFingerprints = new Map();
    this.playerFingerprints = new Map();
  }

  public register(socket: Socket): void {
    socket.on('create_room', (payload, ack) =>
      this.handleCreateRoom(socket, payload, ack)
    );
    socket.on('join_room', (payload, ack) =>
      this.handleJoinRoom(socket, payload, ack)
    );
    socket.on('rejoin_room', (payload, ack) =>
      this.handleRejoinRoom(socket, payload, ack)
    );
    socket.on('leave_room', () => this.handleLeaveRoom(socket));
    socket.on('toggle_ready', () => this.handleToggleReady(socket));
    socket.on('toggle_spectator', () => this.handleToggleSpectator(socket));
    socket.on('update_settings', (payload) =>
      this.handleUpdateSettings(socket, payload)
    );
    socket.on('start_game', () => this.handleStartGame(socket));
    socket.on('back_to_lobby', () => this.handleBackToLobby(socket));
    socket.on('kick_player', (payload) => this.handleKickPlayer(socket, payload));
    socket.on('votekick', (payload) => this.handleVotekick(socket, payload));
    socket.on('report_player', (payload) => this.handleReportPlayer(socket, payload));
    socket.on('list_public_rooms', (ackOrPayload, maybeAck) =>
      this.handleListPublicRooms(ackOrPayload, maybeAck)
    );

    socket.on('word_chosen', (payload) => this.handleWordChosen(socket, payload));

    socket.on('draw_start', (payload) => this.handleDrawStart(socket, payload));
    socket.on('draw_move', (payload) => this.handleDrawMove(socket, payload));
    socket.on('draw_end', () => this.handleDrawEnd(socket));
    socket.on('canvas_clear', () => this.handleCanvasClear(socket));
    socket.on('draw_undo', () => this.handleDrawUndo(socket));

    socket.on('guess', (payload) => this.handleGuessOrChat(socket, payload));
    socket.on('chat', (payload) => this.handleGuessOrChat(socket, payload));

    socket.on('disconnect', () => this.handleDisconnect(socket));
  }

  private handleCreateRoom(
    socket: Socket,
    payload: unknown,
    ack?: (res: unknown) => void
  ): void {
    const data = this.asRecord(payload);
    const hostName = sanitizePlayerName(data.hostName);
    if (!hostName) {
      this.safeAck(ack, { ok: false, error: 'Please enter a valid name (1–20 chars).' });
      return;
    }

    this.detachSocketFromCurrentRoom(socket);

    const settings = sanitizeRoomSettings(data.settings);
    const avatar = sanitizeAvatar(data.avatar);
    const room = this.roomManager.createRoom(socket.id, settings);
    const player = new Player(socket.id, hostName, avatar, true, false);

    const fingerprint = this.extractFingerprint(data.clientFingerprint);
    if (fingerprint) {
      this.socketFingerprints.set(socket.id, fingerprint);
      this.playerFingerprints.set(player.token, fingerprint);
    }

    room.addPlayer(player);
    this.roomManager.setSocketRoom(socket.id, room.roomId);
    socket.join(room.roomId);

    const gameState = room.getLobbyStateFor(player.id);
    socket.emit('game_state', gameState);

    this.safeAck(ack, {
      ok: true,
      roomId: room.roomId,
      playerId: player.id,
      playerToken: player.token,
      gameState,
    });
  }

  private handleJoinRoom(
    socket: Socket,
    payload: unknown,
    ack?: (res: unknown) => void
  ): void {
    const data = this.asRecord(payload);
    const roomCode = typeof data.roomId === 'string' ? data.roomId.trim().toUpperCase() : '';
    const room = this.roomManager.findRoom(roomCode);

    if (!room) {
      this.safeAck(ack, { ok: false, error: 'Room not found.' });
      return;
    }

    const fingerprint = this.extractFingerprint(data.clientFingerprint);
    const token = typeof data.playerToken === 'string' ? data.playerToken.trim() : '';

    if (
      room.bannedIds.has(socket.id) ||
      (token && room.bannedIds.has(token)) ||
      (fingerprint && room.bannedIds.has(fingerprint))
    ) {
      this.safeAck(ack, { ok: false, error: 'You cannot rejoin this room.' });
      return;
    }

    if (token) {
      const existingByToken = room.findPlayerByToken(token);
      if (existingByToken && !existingByToken.connected) {
        this.completeRejoin(socket, room, existingByToken, fingerprint, ack);
        return;
      }
    }

    const rawName = sanitizePlayerName(data.playerName);
    if (!rawName) {
      this.safeAck(ack, { ok: false, error: 'Please enter a valid name (1–20 chars).' });
      return;
    }

    if (room.bannedNames.has(rawName.toLowerCase())) {
      this.safeAck(ack, { ok: false, error: 'You are banned from this room.' });
      return;
    }

    if (room.players.size >= room.settings.maxPlayers) {
      this.safeAck(ack, { ok: false, error: 'Room is full.' });
      return;
    }

    this.detachSocketFromCurrentRoom(socket);

    const finalName = this.dedupeName(room, rawName);
    const avatar = sanitizeAvatar(data.avatar);
    const isSpectator = Boolean(data.spectator);
    const player = new Player(socket.id, finalName, avatar, false, isSpectator);

    if (fingerprint) {
      this.socketFingerprints.set(socket.id, fingerprint);
      this.playerFingerprints.set(player.token, fingerprint);
    }

    room.addPlayer(player);
    this.roomManager.setSocketRoom(socket.id, room.roomId);
    socket.join(room.roomId);

    const playersList = room.getPublicPlayers();
    room.broadcast('player_joined', {
      player: player.toPublic(),
      players: playersList,
    });
    room.broadcastPlayers();

    room.broadcast('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${player.name} joined the room.`,
      type: 'system',
    });

    const gameState = room.getLobbyStateFor(player.id);
    socket.emit('game_state', gameState);
    if (room.game) {
      socket.emit('canvas_state', { strokes: room.game.getAllStrokes() });
    }

    this.safeAck(ack, {
      ok: true,
      roomId: room.roomId,
      playerId: player.id,
      playerToken: player.token,
      gameState,
    });
  }

  private handleRejoinRoom(
    socket: Socket,
    payload: unknown,
    ack?: (res: unknown) => void
  ): void {
    const data = this.asRecord(payload);
    const roomCode = typeof data.roomId === 'string' ? data.roomId.trim().toUpperCase() : '';
    const token = typeof data.playerToken === 'string' ? data.playerToken.trim() : '';
    const fingerprint = this.extractFingerprint(data.clientFingerprint);

    const room = this.roomManager.findRoom(roomCode);
    if (!room) {
      this.safeAck(ack, { ok: false, error: 'Room not found.' });
      return;
    }

    if (
      room.bannedIds.has(socket.id) ||
      (token && room.bannedIds.has(token)) ||
      (fingerprint && room.bannedIds.has(fingerprint))
    ) {
      this.safeAck(ack, { ok: false, error: 'You cannot rejoin this room.' });
      return;
    }

    if (!token) {
      this.safeAck(ack, { ok: false, error: 'Missing session token.' });
      return;
    }

    const player = room.findPlayerByToken(token);
    if (!player) {
      this.safeAck(ack, { ok: false, error: 'Session expired.' });
      return;
    }

    if (player.connected && player.id !== socket.id) {
      this.safeAck(ack, { ok: false, error: 'Session already connected.' });
      return;
    }

    this.completeRejoin(socket, room, player, fingerprint, ack);
  }

  private completeRejoin(
    socket: Socket,
    room: Room,
    player: Player,
    fingerprint: string | null,
    ack?: (res: unknown) => void
  ): void {
    const oldId = player.id;
    player.clearDisconnectTimer();
    room.cancelEmptyTimer();

    if (oldId !== socket.id) {
      room.players.delete(oldId);
      this.roomManager.removeSocketMapping(oldId);
      player.id = socket.id;
      room.players.set(socket.id, player);
      if (room.hostId === oldId) {
        room.hostId = socket.id;
        player.isHost = true;
      }
      if (room.game) {
        room.game.handlePlayerReconnected(oldId, socket.id);
      }
    }

    player.connected = true;
    if (fingerprint) {
      this.socketFingerprints.set(socket.id, fingerprint);
      this.playerFingerprints.set(player.token, fingerprint);
    }

    this.roomManager.setSocketRoom(socket.id, room.roomId);
    socket.join(room.roomId);

    room.broadcastPlayers();
    room.broadcast('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${player.name} reconnected.`,
      type: 'system',
    });

    const gameState = room.getLobbyStateFor(player.id);
    socket.emit('game_state', gameState);
    if (room.game) {
      socket.emit('canvas_state', { strokes: room.game.getAllStrokes() });
    }

    this.safeAck(ack, {
      ok: true,
      roomId: room.roomId,
      playerId: player.id,
      playerToken: player.token,
      gameState,
    });
  }

  private handleLeaveRoom(socket: Socket): void {
    this.detachSocketFromCurrentRoom(socket);
  }

  private handleToggleReady(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    if (room.game && room.game.phase !== 'lobby') return;

    const player = room.players.get(socket.id);
    if (!player) return;

    if (player.isHost) {
      player.isReady = true;
    } else {
      player.isReady = !player.isReady;
    }

    room.broadcastPlayers();
  }

  private handleToggleSpectator(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    if (room.game && room.game.phase !== 'lobby') return;

    const player = room.players.get(socket.id);
    if (!player) return;

    player.isSpectator = !player.isSpectator;
    if (player.isSpectator) {
      player.isReady = true;
    } else if (!player.isHost) {
      player.isReady = false;
    }
    room.broadcastPlayers();
  }

  private handleUpdateSettings(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    if (room.hostId !== socket.id) return;
    if (room.game && room.game.phase !== 'lobby') return;

    const data = this.asRecord(payload);
    const rawSettings = data.settings !== undefined ? data.settings : data;
    const nextSettings = sanitizeRoomSettings(rawSettings, room.settings);
    room.updateSettings(nextSettings);

    room.broadcast('room_settings', { settings: room.settings });
  }

  private handleStartGame(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    if (room.hostId !== socket.id) {
      socket.emit('error_toast', { message: 'Only the host can start the game.' });
      return;
    }
    if (room.game && room.game.phase !== 'lobby' && room.game.phase !== 'game_over') {
      return;
    }

    const activePlayers = Array.from(room.players.values()).filter(
      (p) => p.connected && !p.isSpectator
    );
    if (activePlayers.length < 2) {
      socket.emit('error_toast', {
        message: 'At least 2 active players are required to start.',
      });
      return;
    }

    const unreadyPlayers = activePlayers.filter((p) => !p.isHost && !p.isReady);
    if (unreadyPlayers.length > 0) {
      socket.emit('error_toast', {
        message: 'All players must be ready before starting.',
      });
      return;
    }

    if (room.game) {
      room.game.cleanup();
    }
    room.game = new Game(room, this.wordService, this.scoreService, this.hintService);
    room.game.start();
  }

  private handleBackToLobby(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    if (room.hostId !== socket.id) return;
    if (!room.game || room.game.phase !== 'game_over') return;

    room.game.cleanup();
    room.game = null;

    for (const player of room.players.values()) {
      player.resetForNewGame();
    }

    for (const player of room.players.values()) {
      room.emitToPlayer(player.id, 'game_state', room.getLobbyStateFor(player.id));
    }
  }

  private handleKickPlayer(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || room.hostId !== socket.id) return;

    const data = this.asRecord(payload);
    const targetId = typeof data.playerId === 'string' ? data.playerId : '';
    const ban = Boolean(data.ban);

    if (!targetId || targetId === socket.id) return;
    const target = room.players.get(targetId);
    if (!target) return;

    this.kickTargetFromRoom(
      room,
      target,
      ban,
      ban ? 'You were banned by the host.' : 'You were kicked by the host.'
    );
  }

  private handleVotekick(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;

    const voter = room.players.get(socket.id);
    if (!voter || voter.isSpectator) return;

    const data = this.asRecord(payload);
    const targetId = typeof data.targetId === 'string' ? data.targetId : '';
    if (!targetId || targetId === socket.id) return;

    const target = room.players.get(targetId);
    if (!target || target.isHost) return;

    let voters = room.votekicks.get(targetId);
    if (!voters) {
      voters = new Set();
      room.votekicks.set(targetId, voters);
    }
    if (voters.has(socket.id)) return;
    voters.add(socket.id);

    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    const needed = Math.max(2, Math.ceil(connectedCount / 2));

    room.broadcast('votekick_update', {
      targetId,
      targetName: target.name,
      votes: voters.size,
      needed,
    });

    room.broadcast('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${voter.name} voted to kick ${target.name} (${voters.size}/${needed}).`,
      type: 'system',
    });

    if (voters.size >= needed) {
      this.kickTargetFromRoom(room, target, false, 'You were votekicked from the room.');
    }
  }

  private handleReportPlayer(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;

    const reporter = room.players.get(socket.id);
    if (!reporter) return;

    const data = this.asRecord(payload);
    const targetId = typeof data.targetId === 'string' ? data.targetId : '';
    if (!targetId || targetId === socket.id) return;

    const target = room.players.get(targetId);
    if (!target) return;

    const rawReason = sanitizeChatText(data.reason);
    const reason = rawReason || 'Inappropriate drawing or behavior';

    let targetReports = room.reports.get(targetId);
    if (!targetReports) {
      targetReports = new Map();
      room.reports.set(targetId, targetReports);
    }

    if (targetReports.has(socket.id)) {
      socket.emit('error_toast', {
        message: `You already reported ${target.name}.`,
      });
      return;
    }

    targetReports.set(socket.id, reason);
    const totalReports = targetReports.size;

    socket.emit('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `Report against ${target.name} submitted.`,
      type: 'system',
    });

    if (room.hostId && room.hostId !== targetId) {
      room.emitToPlayer(room.hostId, 'player_reported', {
        targetId,
        targetName: target.name,
        reporterName: reporter.name,
        reason,
        totalReports,
      });
      room.emitToPlayer(room.hostId, 'chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `Moderation alert: ${reporter.name} reported ${target.name} (${totalReports} total): ${reason}`,
        type: 'system',
      });
    }
  }

  private kickTargetFromRoom(
    room: Room,
    target: Player,
    ban: boolean,
    reason: string
  ): void {
    room.bannedIds.add(target.id);
    room.bannedIds.add(target.token);
    const fp = this.playerFingerprints.get(target.token);
    if (fp) {
      room.bannedIds.add(fp);
    }
    if (ban) {
      room.bannedNames.add(target.name.toLowerCase());
    }

    room.emitToPlayer(target.id, 'kicked', { reason, banned: ban });

    const targetSocket = this.io.sockets.sockets.get(target.id);
    if (targetSocket) {
      targetSocket.leave(room.roomId);
    }

    this.roomManager.removeSocketMapping(target.id);
    room.removePlayer(target.id);

    room.broadcast('player_left', {
      playerId: target.id,
      players: room.getPublicPlayers(),
    });
    room.broadcastPlayers();

    room.broadcast('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${target.name} was ${ban ? 'banned' : 'kicked'} from the room.`,
      type: 'system',
    });

    if (room.game) {
      room.game.handlePlayerRemoved(target.id);
    }

    this.roomManager.scheduleCleanupIfEmpty(room);
  }

  private handleListPublicRooms(
    ackOrPayload: unknown,
    maybeAck?: (res: unknown) => void
  ): void {
    const ack =
      typeof ackOrPayload === 'function'
        ? (ackOrPayload as (res: unknown) => void)
        : maybeAck;
    this.safeAck(ack, this.roomManager.listPublicRooms());
  }

  private handleWordChosen(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;
    const data = this.asRecord(payload);
    if (typeof data.word !== 'string') return;
    room.game.chooseWord(socket.id, data.word);
  }

  private handleDrawStart(socket: Socket, payload: unknown): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;

    const data = this.asRecord(payload);
    const x = Number(data.x);
    const y = Number(data.y);
    const size = Number(data.size);
    const color = typeof data.color === 'string' ? data.color : '#000000';
    const allowedTools: DrawTool[] = ['pen', 'eraser', 'fill'];
    const tool = allowedTools.includes(data.tool as DrawTool)
      ? (data.tool as DrawTool)
      : 'pen';

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(size)) {
      return;
    }

    const drawData = room.game.startStroke(socket.id, x, y, color, size, tool);
    if (drawData) {
      socket.to(room.roomId).emit('draw_data', drawData);
    }
  }

  private handleDrawMove(socket: Socket, payload: unknown): void {
    if (!this.drawLimiter.allow(socket.id)) return;
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;

    const data = this.asRecord(payload);
    const points: Point[] = [];

    if (Array.isArray(data.points)) {
      for (const item of data.points) {
        if (item && typeof item === 'object') {
          const pt = item as Record<string, unknown>;
          const x = Number(pt.x);
          const y = Number(pt.y);
          if (Number.isFinite(x) && Number.isFinite(y)) {
            points.push({ x, y });
          }
        }
      }
    } else {
      const x = Number(data.x);
      const y = Number(data.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        points.push({ x, y });
      }
    }

    if (points.length === 0) return;
    const drawData = room.game.appendStrokePoints(socket.id, points);
    if (drawData) {
      socket.to(room.roomId).emit('draw_data', drawData);
    }
  }

  private handleDrawEnd(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;
    const drawData = room.game.endStroke(socket.id);
    if (drawData) {
      socket.to(room.roomId).emit('draw_data', drawData);
    }
  }

  private handleCanvasClear(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;
    room.game.clearCanvas(socket.id);
  }

  private handleDrawUndo(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room || !room.game) return;
    room.game.undoStroke(socket.id);
  }

  private handleGuessOrChat(socket: Socket, payload: unknown): void {
    if (!this.chatLimiter.allow(socket.id)) {
      socket.emit('error_toast', { message: 'You are sending messages too fast.' });
      return;
    }

    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;

    const data = this.asRecord(payload);
    const text = sanitizeChatText(data.text);
    if (!text) return;

    if (room.game) {
      room.game.handleGuess(socket.id, text);
      return;
    }

    room.broadcast('chat_message', {
      playerId: player.id,
      playerName: player.name,
      text,
      type: 'chat',
    });
  }

  private handleDisconnect(socket: Socket): void {
    this.drawLimiter.remove(socket.id);
    this.chatLimiter.remove(socket.id);
    this.socketFingerprints.delete(socket.id);

    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;

    const player = room.players.get(socket.id);
    if (!player) {
      this.roomManager.removeSocketMapping(socket.id);
      return;
    }

    player.connected = false;
    const wasHost = room.hostId === socket.id;
    let newHost: Player | null = null;
    if (wasHost) {
      newHost = room.reassignHost();
    }

    room.broadcastPlayers();
    if (newHost && newHost.id !== socket.id) {
      room.broadcast('chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `${newHost.name} is now the host.`,
        type: 'system',
      });
    }

    if (room.game) {
      room.game.handlePlayerDisconnect(socket.id);
    }

    const disconnectedId = socket.id;
    player.scheduleDisconnectTimeout(() => {
      if (player.connected) return;
      this.roomManager.removeSocketMapping(player.id);
      const removed = room.removePlayer(player.id);
      if (!removed) return;

      room.broadcast('player_left', {
        playerId: disconnectedId,
        players: room.getPublicPlayers(),
      });
      room.broadcastPlayers();

      room.broadcast('chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `${removed.name} left the room.`,
        type: 'system',
      });

      if (room.game) {
        room.game.handlePlayerRemoved(removed.id);
      }
      this.roomManager.scheduleCleanupIfEmpty(room);
    });
  }

  private detachSocketFromCurrentRoom(socket: Socket): void {
    const room = this.roomManager.getRoomBySocket(socket.id);
    if (!room) return;

    socket.leave(room.roomId);
    this.roomManager.removeSocketMapping(socket.id);
    const wasHost = room.hostId === socket.id;
    const removed = room.removePlayer(socket.id);
    if (!removed) return;

    room.broadcast('player_left', {
      playerId: removed.id,
      players: room.getPublicPlayers(),
    });
    room.broadcastPlayers();

    room.broadcast('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${removed.name} left the room.`,
      type: 'system',
    });

    if (wasHost && room.hostId) {
      const nextHost = room.players.get(room.hostId);
      if (nextHost) {
        room.broadcast('chat_message', {
          playerId: 'system',
          playerName: 'System',
          text: `${nextHost.name} is now the host.`,
          type: 'system',
        });
      }
    }

    if (room.game) {
      room.game.handlePlayerRemoved(removed.id);
    }

    this.roomManager.scheduleCleanupIfEmpty(room);
  }

  private dedupeName(room: Room, name: string): string {
    const existing = new Set(
      Array.from(room.players.values()).map((p) => p.name.toLowerCase())
    );
    if (!existing.has(name.toLowerCase())) {
      return name;
    }
    for (let suffix = 2; suffix < 99; suffix++) {
      const tag = ` ${suffix}`;
      const candidate = `${name.slice(0, 20 - tag.length)}${tag}`;
      if (!existing.has(candidate.toLowerCase())) {
        return candidate;
      }
    }
    return name;
  }

  private extractFingerprint(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length >= 6 && trimmed.length <= 64 ? trimmed : null;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (value && typeof value === 'object') {
      return value as Record<string, unknown>;
    }
    return {};
  }

  private safeAck(ack: ((res: unknown) => void) | undefined, data: unknown): void {
    if (typeof ack === 'function') {
      ack(data);
    }
  }
}
