import { Server } from 'socket.io';
import { PublicRoomInfo, RoomSettings } from '../types';
import { generateRoomCode } from '../utils/roomCode';
import { Room } from './Room';

export class RoomManager {
  private readonly rooms: Map<string, Room>;
  private readonly socketToRoom: Map<string, string>;
  private readonly io: Server;

  constructor(io: Server) {
    this.rooms = new Map();
    this.socketToRoom = new Map();
    this.io = io;
  }

  public createRoom(hostId: string, settings: RoomSettings): Room {
    const roomId = generateRoomCode((code) => this.rooms.has(code));
    const room = new Room(roomId, hostId, settings, this.io);
    this.rooms.set(roomId, room);
    return room;
  }

  public findRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  public deleteRoom(roomId: string): void {
    const key = roomId.trim().toUpperCase();
    const room = this.rooms.get(key);
    if (!room) return;

    for (const playerId of room.players.keys()) {
      this.socketToRoom.delete(playerId);
    }
    room.cleanup();
    this.rooms.delete(key);
  }

  public setSocketRoom(socketId: string, roomId: string): void {
    this.socketToRoom.set(socketId, roomId.trim().toUpperCase());
  }

  public removeSocketMapping(socketId: string): void {
    this.socketToRoom.delete(socketId);
  }

  public getRoomBySocket(socketId: string): Room | undefined {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return undefined;
    return this.rooms.get(roomId);
  }

  public listPublicRooms(): PublicRoomInfo[] {
    const result: PublicRoomInfo[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPrivate) {
        const info = room.toPublicInfo();
        if (info.players > 0) {
          result.push(info);
        }
      }
    }
    return result.sort((a, b) => b.players - a.players);
  }

  public scheduleCleanupIfEmpty(room: Room): void {
    if (room.isEmpty()) {
      room.scheduleEmptyCleanup(() => {
        this.deleteRoom(room.roomId);
      });
    }
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public cleanupAll(): void {
    for (const roomId of Array.from(this.rooms.keys())) {
      this.deleteRoom(roomId);
    }
  }
}
