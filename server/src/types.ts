export type WordMode = 'normal' | 'hidden' | 'combination';
export type WordLanguage = 'en' | 'es' | 'fr' | 'de' | 'hi';
export type WordCategory =
  | 'animals'
  | 'objects'
  | 'actions'
  | 'food'
  | 'places'
  | 'professions'
  | 'sports';
export type GamePhase = 'lobby' | 'choosing_word' | 'drawing' | 'round_end' | 'game_over';
export type DrawTool = 'pen' | 'eraser' | 'fill';

export interface AvatarConfig {
  emoji: string;
  color: string;
}

export interface RoomSettings {
  maxPlayers: number;
  rounds: number;
  drawTime: number;
  wordCount: number;
  hints: number;
  wordMode: WordMode;
  language: WordLanguage;
  categories: WordCategory[];
  isPrivate: boolean;
  customWords: string;
}

export interface PublicPlayer {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  isReady: boolean;
  hasGuessed: boolean;
  connected: boolean;
  avatar: AvatarConfig;
  scoreThisRound: number;
  isSpectator: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  color: string;
  size: number;
  tool: DrawTool;
  points: Point[];
}

export type DrawDataPayload =
  | {
      type: 'start';
      strokeId: string;
      x: number;
      y: number;
      color: string;
      size: number;
      tool: DrawTool;
    }
  | {
      type: 'move';
      strokeId: string;
      points: Point[];
    }
  | {
      type: 'end';
      strokeId: string;
    }
  | {
      type: 'fill';
      strokeId: string;
      x: number;
      y: number;
      color: string;
    };

export interface PublicRoomInfo {
  roomId: string;
  hostName: string;
  players: number;
  maxPlayers: number;
  rounds: number;
  inGame: boolean;
  wordMode: WordMode;
  language: WordLanguage;
}

export interface ChatMessagePayload {
  playerId: string;
  playerName: string;
  text: string;
  type: 'chat' | 'system' | 'correct' | 'close';
  guessedOnly?: boolean;
  timestamp?: number;
}

export interface GameStatePayload {
  roomId: string;
  hostId: string;
  settings: RoomSettings;
  phase: GamePhase;
  round: number;
  totalRounds: number;
  drawerId: string | null;
  maskedWord: string;
  wordLength: number;
  timeLeft: number;
  players: PublicPlayer[];
  hintsRevealed: number;
  word?: string;
  wordOptions?: string[];
  strokes?: Stroke[];
  turnPoints?: Record<string, number>;
  lastRoundWord?: string;
  lastRoundStrokes?: Stroke[];
}

export interface RoundStartPayload {
  drawerId: string;
  wordOptions?: string[];
  drawTime: number;
  round: number;
  totalRounds: number;
  choiceTimeLeft: number;
}

export interface RoundEndPayload {
  word: string;
  scores: Record<string, number>;
  turnPoints: Record<string, number>;
  nextDrawer: string | null;
  strokes: Stroke[];
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  avatar: AvatarConfig;
  rank: number;
}

export interface GameOverPayload {
  winner: LeaderboardEntry | null;
  winners: LeaderboardEntry[];
  leaderboard: LeaderboardEntry[];
}

export interface GuessResultPayload {
  correct: boolean;
  playerId: string;
  playerName: string;
  points: number;
}

export interface VotekickUpdatePayload {
  targetId: string;
  targetName: string;
  votes: number;
  needed: number;
}

export interface PlayerReportedPayload {
  targetId: string;
  targetName: string;
  reporterName: string;
  reason: string;
  totalReports: number;
}
