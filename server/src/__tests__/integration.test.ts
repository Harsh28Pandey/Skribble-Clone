import { AddressInfo } from 'net';
import { io as createClient, Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppServer } from '../index';
import {
  ChatMessagePayload,
  DrawDataPayload,
  GameStatePayload,
  GuessResultPayload,
  PlayerReportedPayload,
  RoundEndPayload,
  RoundStartPayload,
  Stroke,
} from '../types';

function connectSocket(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const client = createClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for event "${event}"`));
    }, timeoutMs);

    const handler = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(event, handler);
  });
}

function emitWithAck<T>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: T) => resolve(res));
    } else {
      socket.emit(event, payload, (res: T) => resolve(res));
    }
  });
}

describe('Socket.IO multiplayer turn integration', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it('simulates 3 clients playing one full turn with drawing, guessing, chat privacy, and scoring', async () => {
    const { server, io, roomManager } = createAppServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;

    const c1 = await connectSocket(port);
    const c2 = await connectSocket(port);
    const c3 = await connectSocket(port);

    cleanups.push(async () => {
      c1.disconnect();
      c2.disconnect();
      c3.disconnect();
      roomManager.cleanupAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const createRes = await emitWithAck<{
      ok: boolean;
      roomId: string;
      playerId: string;
    }>(c1, 'create_room', {
      hostName: 'Alice',
      settings: {
        rounds: 2,
        drawTime: 30,
        wordCount: 3,
        hints: 1,
        isPrivate: false,
      },
    });

    expect(createRes.ok).toBe(true);
    expect(createRes.roomId).toHaveLength(6);

    const publicRooms = await emitWithAck<Array<{ roomId: string }>>(
      c2,
      'list_public_rooms'
    );
    expect(publicRooms.some((r) => r.roomId === createRes.roomId)).toBe(true);

    const join2 = await emitWithAck<{ ok: boolean }>(c2, 'join_room', {
      roomId: createRes.roomId,
      playerName: 'Bob',
    });
    const join3 = await emitWithAck<{ ok: boolean }>(c3, 'join_room', {
      roomId: createRes.roomId,
      playerName: 'Charlie',
    });
    expect(join2.ok).toBe(true);
    expect(join3.ok).toBe(true);

    c2.emit('toggle_ready');
    c3.emit('toggle_ready');

    await new Promise((r) => setTimeout(r, 50));

    const roundStart1 = waitForEvent<RoundStartPayload>(c1, 'round_start');
    const roundStart2 = waitForEvent<RoundStartPayload>(c2, 'round_start');
    const roundStart3 = waitForEvent<RoundStartPayload>(c3, 'round_start');

    c1.emit('start_game');

    const [rs1, rs2, rs3] = await Promise.all([roundStart1, roundStart2, roundStart3]);
    expect(rs1.drawerId).toBe(c1.id);
    expect(rs1.wordOptions).toHaveLength(3);
    expect(rs2.wordOptions).toBeUndefined();
    expect(rs3.wordOptions).toBeUndefined();

    const chosenWord = rs1.wordOptions![0];

    const state1Promise = waitForEvent<GameStatePayload>(c1, 'game_state');
    const state2Promise = waitForEvent<GameStatePayload>(c2, 'game_state');
    const state3Promise = waitForEvent<GameStatePayload>(c3, 'game_state');

    c1.emit('word_chosen', { word: chosenWord });

    const [gs1, gs2, gs3] = await Promise.all([state1Promise, state2Promise, state3Promise]);
    expect(gs1.phase).toBe('drawing');
    expect(gs1.word).toBe(chosenWord);
    expect(gs2.word).toBeUndefined();
    expect(gs3.word).toBeUndefined();
    expect(gs2.maskedWord).toContain('_');

    const drawStart2 = waitForEvent<DrawDataPayload>(c2, 'draw_data');
    const drawStart3 = waitForEvent<DrawDataPayload>(c3, 'draw_data');
    c1.emit('draw_start', { x: 100, y: 120, color: '#EF130B', size: 10, tool: 'pen' });
    const [receivedStart2, receivedStart3] = await Promise.all([drawStart2, drawStart3]);
    expect(receivedStart2.type).toBe('start');
    expect(receivedStart3.type).toBe('start');

    const drawMove2 = waitForEvent<DrawDataPayload>(c2, 'draw_data');
    const drawMove3 = waitForEvent<DrawDataPayload>(c3, 'draw_data');
    c1.emit('draw_move', { points: [{ x: 150, y: 180 }, { x: 200, y: 220 }] });
    const [receivedMove2, receivedMove3] = await Promise.all([drawMove2, drawMove3]);
    expect(receivedMove2.type).toBe('move');
    expect(receivedMove3.type).toBe('move');

    c1.emit('draw_end', {});
    await new Promise((r) => setTimeout(r, 30));

    const undoCanvasPromise = waitForEvent<{ strokes: Stroke[] }>(c2, 'canvas_state');
    c1.emit('draw_undo', {});
    const afterUndo = await undoCanvasPromise;
    expect(afterUndo.strokes).toHaveLength(0);

    const guessResult2 = waitForEvent<GuessResultPayload>(c2, 'guess_result');
    c2.emit('guess', { text: `  ${chosenWord.toUpperCase()}!!  ` });
    const gr2 = await guessResult2;
    expect(gr2.correct).toBe(true);
    expect(gr2.playerId).toBe(c2.id);
    expect(gr2.points).toBeGreaterThan(100);

    let c3SawSecretChat = false;
    const c3ChatListener = (msg: ChatMessagePayload) => {
      if (msg.text === 'nice drawing!') {
        c3SawSecretChat = true;
      }
    };
    c3.on('chat_message', c3ChatListener);

    const c1SawGuessedChat = waitForEvent<ChatMessagePayload>(c1, 'chat_message');
    c2.emit('chat', { text: 'nice drawing!' });
    const msgAtDrawer = await c1SawGuessedChat;
    expect(msgAtDrawer.text).toBe('nice drawing!');
    expect(msgAtDrawer.guessedOnly).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(c3SawSecretChat).toBe(false);
    c3.off('chat_message', c3ChatListener);

    const roundEndPromise = waitForEvent<RoundEndPayload>(c1, 'round_end');
    c3.emit('guess', { text: chosenWord });
    const roundEnd = await roundEndPromise;

    expect(roundEnd.word).toBe(chosenWord);
    expect(roundEnd.turnPoints[c1.id!]).toBeGreaterThan(0);
    expect(roundEnd.turnPoints[c2.id!]).toBeGreaterThan(0);
    expect(roundEnd.turnPoints[c3.id!]).toBeGreaterThan(0);
    expect(roundEnd.nextDrawer).toBe(c2.id);
  });

  it('migrates host and ends turn gracefully when drawer-host disconnects mid-turn', async () => {
    const { server, io, roomManager } = createAppServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;

    const c1 = await connectSocket(port);
    const c2 = await connectSocket(port);
    const c3 = await connectSocket(port);

    cleanups.push(async () => {
      c1.disconnect();
      c2.disconnect();
      c3.disconnect();
      roomManager.cleanupAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const createRes = await emitWithAck<{ ok: boolean; roomId: string }>(
      c1,
      'create_room',
      { hostName: 'HostOne', settings: { rounds: 2, drawTime: 30 } }
    );
    await emitWithAck(c2, 'join_room', { roomId: createRes.roomId, playerName: 'PlayerTwo' });
    await emitWithAck(c3, 'join_room', { roomId: createRes.roomId, playerName: 'PlayerThree' });
    c2.emit('toggle_ready');
    c3.emit('toggle_ready');
    await new Promise((r) => setTimeout(r, 50));

    const rs1Promise = waitForEvent<RoundStartPayload>(c1, 'round_start');
    c1.emit('start_game');
    const rs1 = await rs1Promise;
    expect(rs1.drawerId).toBe(c1.id);

    const gs2Promise = waitForEvent<GameStatePayload>(c2, 'game_state');
    c1.emit('word_chosen', { word: rs1.wordOptions![0] });
    await gs2Promise;

    const roundEndOnDisconnect = waitForEvent<RoundEndPayload>(c2, 'round_end');
    const hostUpdatedPromise = waitForEvent<{ hostId: string }>(c2, 'players_updated');
    c1.disconnect();

    const [roundEnd, playersUpdate] = await Promise.all([
      roundEndOnDisconnect,
      hostUpdatedPromise,
    ]);
    expect(playersUpdate.hostId).toBe(c2.id);
    expect(roundEnd.turnPoints[c1.id!] || 0).toBe(0);
  });

  it('serves /health and SPA fallback /room/:id, supports token rejoin, and blocks kicked players', async () => {
    const { server, io, roomManager } = createAppServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;

    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toEqual({ status: 'ok' });

    const spaRes = await fetch(`http://127.0.0.1:${port}/room/XYZ789`);
    expect(spaRes.status).toBe(200);
    const html = await spaRes.text();
    expect(html).toContain('<div id="root"></div>');

    const c1 = await connectSocket(port);
    const c2 = await connectSocket(port);
    let c2Reconnected: Socket | null = null;
    const c3 = await connectSocket(port);

    cleanups.push(async () => {
      c1.disconnect();
      c2.disconnect();
      c2Reconnected?.disconnect();
      c3.disconnect();
      roomManager.cleanupAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const createRes = await emitWithAck<{
      ok: boolean;
      roomId: string;
    }>(c1, 'create_room', { hostName: 'Host', settings: { rounds: 2 } });

    const join2 = await emitWithAck<{
      ok: boolean;
      playerToken: string;
    }>(c2, 'join_room', {
      roomId: createRes.roomId,
      playerName: 'ReconnectUser',
    });
    expect(join2.ok).toBe(true);

    c2.disconnect();
    await new Promise((r) => setTimeout(r, 50));

    c2Reconnected = await connectSocket(port);
    const rejoinRes = await emitWithAck<{
      ok: boolean;
      gameState?: GameStatePayload;
    }>(c2Reconnected, 'rejoin_room', {
      roomId: createRes.roomId,
      playerToken: join2.playerToken,
    });
    expect(rejoinRes.ok).toBe(true);
    expect(rejoinRes.gameState?.players.some((p) => p.name === 'ReconnectUser')).toBe(
      true
    );

    const join3 = await emitWithAck<{
      ok: boolean;
      playerId: string;
      playerToken: string;
    }>(c3, 'join_room', {
      roomId: createRes.roomId,
      playerName: 'BannedUser',
    });
    expect(join3.ok).toBe(true);

    const kickedPromise = waitForEvent<{ reason: string }>(c3, 'kicked');
    c1.emit('kick_player', { playerId: join3.playerId, ban: true });
    await kickedPromise;

    const rejoinBanned = await emitWithAck<{ ok: boolean; error?: string }>(
      c3,
      'join_room',
      {
        roomId: createRes.roomId,
        playerName: 'BannedUser',
        playerToken: join3.playerToken,
      }
    );
    expect(rejoinBanned.ok).toBe(false);
  });

  it('forwards player reports to the host and blocks duplicate reports', async () => {
    const { server, io, roomManager } = createAppServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;

    const host = await connectSocket(port);
    const reporter = await connectSocket(port);
    const target = await connectSocket(port);

    cleanups.push(async () => {
      host.disconnect();
      reporter.disconnect();
      target.disconnect();
      roomManager.cleanupAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const createRes = await emitWithAck<{ ok: boolean; roomId: string }>(
      host,
      'create_room',
      { hostName: 'ModHost', settings: { rounds: 2 } }
    );
    await emitWithAck(reporter, 'join_room', {
      roomId: createRes.roomId,
      playerName: 'Reporter',
    });
    const targetJoin = await emitWithAck<{ ok: boolean; playerId: string }>(
      target,
      'join_room',
      {
        roomId: createRes.roomId,
        playerName: 'Troll',
      }
    );

    const hostAlertPromise = waitForEvent<PlayerReportedPayload>(
      host,
      'player_reported'
    );
    reporter.emit('report_player', {
      targetId: targetJoin.playerId,
      reason: 'Off-topic drawing',
    });
    const alert = await hostAlertPromise;
    expect(alert.targetName).toBe('Troll');
    expect(alert.reporterName).toBe('Reporter');
    expect(alert.totalReports).toBe(1);

    const dupToastPromise = waitForEvent<{ message: string }>(
      reporter,
      'error_toast'
    );
    reporter.emit('report_player', {
      targetId: targetJoin.playerId,
      reason: 'Repeat report',
    });
    const dupToast = await dupToastPromise;
    expect(dupToast.message).toContain('already reported');
  });
});
