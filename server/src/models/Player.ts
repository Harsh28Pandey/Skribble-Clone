import { AvatarConfig, PublicPlayer } from '../types';
import { RECONNECT_GRACE_MS } from '../config';
import { randomUUID } from 'crypto';

export class Player {
  public id: string;
  public readonly token: string;
  public name: string;
  public score: number;
  public isHost: boolean;
  public isReady: boolean;
  public hasGuessed: boolean;
  public connected: boolean;
  public avatar: AvatarConfig;
  public scoreThisRound: number;
  public isSpectator: boolean;
  public disconnectTimer: NodeJS.Timeout | null;

  constructor(
    id: string,
    name: string,
    avatar: AvatarConfig,
    isHost = false,
    isSpectator = false,
    token?: string
  ) {
    this.id = id;
    this.token = token || randomUUID();
    this.name = name;
    this.score = 0;
    this.isHost = isHost;
    this.isReady = isHost;
    this.hasGuessed = false;
    this.connected = true;
    this.avatar = avatar;
    this.scoreThisRound = 0;
    this.isSpectator = isSpectator;
    this.disconnectTimer = null;
  }

  public clearDisconnectTimer(): void {
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
  }

  public scheduleDisconnectTimeout(onExpire: () => void): void {
    this.clearDisconnectTimer();
    this.disconnectTimer = setTimeout(() => {
      this.disconnectTimer = null;
      onExpire();
    }, RECONNECT_GRACE_MS);
  }

  public resetForNewGame(): void {
    this.score = 0;
    this.hasGuessed = false;
    this.scoreThisRound = 0;
    this.isReady = this.isHost;
  }

  public resetForNewTurn(): void {
    this.hasGuessed = false;
    this.scoreThisRound = 0;
  }

  public toPublic(): PublicPlayer {
    return {
      id: this.id,
      name: this.name,
      score: this.score,
      isHost: this.isHost,
      isReady: this.isReady,
      hasGuessed: this.hasGuessed,
      connected: this.connected,
      avatar: this.avatar,
      scoreThisRound: this.scoreThisRound,
      isSpectator: this.isSpectator,
    };
  }
}
