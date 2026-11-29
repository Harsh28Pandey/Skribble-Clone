import { Server } from 'socket.io';
import { EMPTY_ROOM_TTL_MS } from '../config';
import {
  GameStatePayload,
  PublicPlayer,
  PublicRoomInfo,
  RoomSettings,
} from '../types';
import { parseCustomWords } from '../utils/sanitize';
import { Game } from './Game';
import { Player } from './Player';

export class Room {
  public readonly roomId: string;
  public isPrivate: boolean;
  public settings: RoomSettings;
  public readonly players: Map<string, Player>;
  public hostId: string;
  public game: Game | null;
  public readonly bannedIds: Set<string>;
  public readonly bannedNames: Set<string>;
  public customWords: string[];
  public readonly votekicks: Map<string, Set<string>>;
  public readonly reports: Map<string, Map<string, string>>;

  private readonly io: Server;
  private emptyTimer: NodeJS.Timeout | null;

  constructor(
    roomId: string,
    hostId: string,
    settings: RoomSettings,
    io: Server
  ) {
    this.roomId = roomId;
    this.hostId = hostId;
    this.settings = { ...settings };
    this.isPrivate = settings.isPrivate;
    this.players = new Map();
    this.game = null;
    this.bannedIds = new Set();
    this.bannedNames = new Set();
    this.customWords = parseCustomWords(settings.customWords);
    this.votekicks = new Map();
    this.reports = new Map();
    this.io = io;
    this.emptyTimer = null;
  }

  public addPlayer(player: Player): void {
    this.cancelEmptyTimer();
    this.players.set(player.id, player);
  }

  public removePlayer(playerId: string): Player | undefined {
    const removed = this.players.get(playerId);
    if (!removed) return undefined;

    removed.clearDisconnectTimer();
    this.players.delete(playerId);
    this.votekicks.delete(playerId);
    this.reports.delete(playerId);
    for (const voters of this.votekicks.values()) {
      voters.delete(playerId);
    }
    for (const reporters of this.reports.values()) {
      reporters.delete(playerId);
    }

    if (this.hostId === playerId) {
      this.reassignHost();
    }

    return removed;
  }

  public reassignHost(): Player | null {
    for (const player of this.players.values()) {
      player.isHost = false;
    }

    const nextHost =
      Array.from(this.players.values()).find((p) => p.connected && !p.isSpectator) ||
      Array.from(this.players.values()).find((p) => p.connected) ||
      Array.from(this.players.values())[0] ||
      null;

    if (nextHost) {
      nextHost.isHost = true;
      nextHost.isReady = true;
      this.hostId = nextHost.id;
    } else {
      this.hostId = '';
    }

    return nextHost;
  }

  public updateSettings(nextSettings: RoomSettings): void {
    this.settings = { ...nextSettings };
    this.isPrivate = nextSettings.isPrivate;
    this.customWords = parseCustomWords(nextSettings.customWords);
  }

  public getPublicPlayers(): PublicPlayer[] {
    return Array.from(this.players.values()).map((p) => p.toPublic());
  }

  public getLobbyStateFor(playerId: string): GameStatePayload {
    if (this.game) {
      return this.game.getStateFor(playerId);
    }

    return {
      roomId: this.roomId,
      hostId: this.hostId,
      settings: this.settings,
      phase: 'lobby',
      round: 0,
      totalRounds: this.settings.rounds,
      drawerId: null,
      maskedWord: '',
      wordLength: 0,
      timeLeft: 0,
      players: this.getPublicPlayers(),
      hintsRevealed: 0,
      strokes: [],
    };
  }

  public broadcast(event: string, data: unknown, excludePlayerId?: string): void {
    if (excludePlayerId) {
      this.io.to(this.roomId).except(excludePlayerId).emit(event, data);
      return;
    }
    this.io.to(this.roomId).emit(event, data);
  }

  public emitToPlayer(playerId: string, event: string, data: unknown): void {
    this.io.to(playerId).emit(event, data);
  }

  public broadcastPlayers(): void {
    this.broadcast('players_updated', {
      players: this.getPublicPlayers(),
      hostId: this.hostId,
    });
  }

  public toPublicInfo(): PublicRoomInfo {
    const host = this.players.get(this.hostId);
    const inGame =
      this.game !== null &&
      this.game.phase !== 'lobby' &&
      this.game.phase !== 'game_over';

    return {
      roomId: this.roomId,
      hostName: host?.name || 'Host',
      players: Array.from(this.players.values()).filter((p) => p.connected).length,
      maxPlayers: this.settings.maxPlayers,
      rounds: this.settings.rounds,
      inGame,
      wordMode: this.settings.wordMode,
      language: this.settings.language,
    };
  }

  public isEmpty(): boolean {
    return this.players.size === 0;
  }

  public scheduleEmptyCleanup(onExpire: () => void): void {
    this.cancelEmptyTimer();
    this.emptyTimer = setTimeout(() => {
      this.emptyTimer = null;
      if (this.isEmpty()) {
        onExpire();
      }
    }, EMPTY_ROOM_TTL_MS);
  }

  public cancelEmptyTimer(): void {
    if (this.emptyTimer) {
      clearTimeout(this.emptyTimer);
      this.emptyTimer = null;
    }
  }

  public findPlayerByToken(token: string): Player | undefined {
    for (const player of this.players.values()) {
      if (player.token === token) {
        return player;
      }
    }
    return undefined;
  }

  public cleanup(): void {
    this.cancelEmptyTimer();
    if (this.game) {
      this.game.cleanup();
      this.game = null;
    }
    for (const player of this.players.values()) {
      player.clearDisconnectTimer();
    }
  }
}
