import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_BRUSH_SIZE,
  MIN_BRUSH_SIZE,
  ROUND_END_DELAY_MS,
  WORD_CHOICE_TIME_S,
} from '../config';
import { HintService } from '../services/HintService';
import { ScoreService } from '../services/ScoreService';
import { WordService } from '../services/WordService';
import {
  DrawDataPayload,
  DrawTool,
  GameOverPayload,
  GamePhase,
  GameStatePayload,
  LeaderboardEntry,
  Point,
  RoundEndPayload,
  RoundStartPayload,
  Stroke,
} from '../types';
import { containsTargetWord, matchGuess } from '../utils/matchGuess';
import { Room } from './Room';
import { randomUUID } from 'crypto';

export class Game {
  private readonly room: Room;
  private readonly wordService: WordService;
  private readonly scoreService: ScoreService;
  private readonly hintService: HintService;

  public phase: GamePhase;
  public round: number;
  public totalRounds: number;
  public turnOrder: string[];
  public turnIndex: number;
  public currentDrawerId: string | null;
  public currentWord: string;
  public wordOptions: string[];
  public timeLeft: number;
  public hintsRevealed: number;
  public strokes: Stroke[];
  public lastRoundWord: string;
  public lastRoundStrokes: Stroke[];

  private activeStroke: Stroke | null;
  private revealedIndices: Set<number>;
  private hintTriggerTimesLeft: Set<number>;
  private usedWords: Set<string>;
  private turnPoints: Record<string, number>;
  private guessOrderCount: number;
  private guesserPointsEarned: number[];
  private choiceTimer: NodeJS.Timeout | null;
  private drawTimer: NodeJS.Timeout | null;
  private roundEndTimer: NodeJS.Timeout | null;
  private lowPlayerTimer: NodeJS.Timeout | null;

  constructor(
    room: Room,
    wordService: WordService,
    scoreService: ScoreService,
    hintService: HintService
  ) {
    this.room = room;
    this.wordService = wordService;
    this.scoreService = scoreService;
    this.hintService = hintService;

    this.phase = 'lobby';
    this.round = 1;
    this.totalRounds = room.settings.rounds;
    this.turnOrder = [];
    this.turnIndex = 0;
    this.currentDrawerId = null;
    this.currentWord = '';
    this.wordOptions = [];
    this.timeLeft = 0;
    this.hintsRevealed = 0;
    this.strokes = [];
    this.lastRoundWord = '';
    this.lastRoundStrokes = [];

    this.activeStroke = null;
    this.revealedIndices = new Set();
    this.hintTriggerTimesLeft = new Set();
    this.usedWords = new Set();
    this.turnPoints = {};
    this.guessOrderCount = 0;
    this.guesserPointsEarned = [];
    this.choiceTimer = null;
    this.drawTimer = null;
    this.roundEndTimer = null;
    this.lowPlayerTimer = null;
  }

  public start(): void {
    this.clearAllTimers();
    this.totalRounds = this.room.settings.rounds;
    this.round = 1;
    this.usedWords.clear();
    this.lastRoundWord = '';
    this.lastRoundStrokes = [];

    for (const player of this.room.players.values()) {
      player.resetForNewGame();
    }

    this.buildTurnOrder();
    this.turnIndex = 0;
    this.startTurn();
  }

  private buildTurnOrder(): void {
    this.turnOrder = Array.from(this.room.players.values())
      .filter((p) => p.connected && !p.isSpectator)
      .map((p) => p.id);
  }

  public startTurn(): void {
    this.clearTurnTimers();

    if (this.getActiveConnectedCount() < 2) {
      this.endGame();
      return;
    }

    while (this.turnIndex < this.turnOrder.length) {
      const candidateId = this.turnOrder[this.turnIndex];
      const candidate = this.room.players.get(candidateId);
      if (candidate && candidate.connected && !candidate.isSpectator) {
        break;
      }
      this.turnIndex++;
    }

    if (this.turnIndex >= this.turnOrder.length) {
      this.advanceRoundOrEnd();
      return;
    }

    const drawerId = this.turnOrder[this.turnIndex];
    this.currentDrawerId = drawerId;
    this.currentWord = '';
    this.strokes = [];
    this.activeStroke = null;
    this.revealedIndices.clear();
    this.hintTriggerTimesLeft.clear();
    this.hintsRevealed = 0;
    this.turnPoints = {};
    this.guessOrderCount = 0;
    this.guesserPointsEarned = [];

    for (const player of this.room.players.values()) {
      player.resetForNewTurn();
    }

    this.wordOptions = this.wordService.getWordOptions(
      this.room.settings.wordCount,
      this.usedWords,
      this.room.settings.wordMode,
      this.room.settings.customWords,
      this.room.settings.language,
      this.room.settings.categories
    );

    this.phase = 'choosing_word';
    this.timeLeft = WORD_CHOICE_TIME_S;

    this.room.broadcast('canvas_state', { strokes: [] });

    for (const player of this.room.players.values()) {
      const payload: RoundStartPayload = {
        drawerId,
        drawTime: this.room.settings.drawTime,
        round: this.round,
        totalRounds: this.totalRounds,
        choiceTimeLeft: WORD_CHOICE_TIME_S,
      };
      if (player.id === drawerId) {
        payload.wordOptions = this.wordOptions;
      }
      this.room.emitToPlayer(player.id, 'round_start', payload);
    }

    this.broadcastGameState();

    this.choiceTimer = setInterval(() => {
      if (this.phase !== 'choosing_word') {
        this.clearChoiceTimer();
        return;
      }
      this.timeLeft = Math.max(0, this.timeLeft - 1);
      this.room.broadcast('timer_tick', { timeLeft: this.timeLeft });

      if (this.timeLeft <= 0) {
        this.clearChoiceTimer();
        const fallback = this.wordOptions[Math.floor(Math.random() * this.wordOptions.length)];
        if (this.currentDrawerId && fallback) {
          this.chooseWord(this.currentDrawerId, fallback);
        }
      }
    }, 1000);
  }

  public chooseWord(playerId: string, word: string): boolean {
    if (this.phase !== 'choosing_word') return false;
    if (playerId !== this.currentDrawerId) return false;
    if (!this.wordOptions.includes(word)) return false;

    this.clearChoiceTimer();
    this.currentWord = word;
    this.usedWords.add(word.toLowerCase());
    this.wordOptions = [];
    this.phase = 'drawing';
    this.timeLeft = this.room.settings.drawTime;
    this.revealedIndices.clear();
    this.hintsRevealed = 0;

    const hintTimes = this.hintService.getHintTriggerTimesLeft(
      this.room.settings.drawTime,
      this.room.settings.hints,
      this.currentWord,
      this.room.settings.wordMode
    );
    this.hintTriggerTimesLeft = new Set(hintTimes);

    this.broadcastGameState();

    const drawer = this.room.players.get(playerId);
    if (drawer) {
      this.room.broadcast('chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `${drawer.name} is drawing now!`,
        type: 'system',
      });
    }

    this.drawTimer = setInterval(() => {
      if (this.phase !== 'drawing') {
        this.clearDrawTimer();
        return;
      }

      this.timeLeft = Math.max(0, this.timeLeft - 1);
      this.room.broadcast('timer_tick', { timeLeft: this.timeLeft });

      if (this.timeLeft > 0 && this.hintTriggerTimesLeft.has(this.timeLeft)) {
        this.hintTriggerTimesLeft.delete(this.timeLeft);
        this.revealHint();
      }

      if (this.timeLeft <= 0) {
        this.endTurn('timeout');
      }
    }, 1000);

    return true;
  }

  public revealHint(): void {
    if (this.phase !== 'drawing' || !this.currentWord) return;
    if (this.room.settings.wordMode === 'hidden') return;

    const revealed = this.hintService.revealRandomLetter(
      this.currentWord,
      this.revealedIndices
    );
    if (!revealed) return;

    this.hintsRevealed++;
    const maskedWord = this.hintService.buildMaskedWord(
      this.currentWord,
      this.revealedIndices,
      this.room.settings.wordMode
    );

    for (const player of this.room.players.values()) {
      if (player.id !== this.currentDrawerId) {
        this.room.emitToPlayer(player.id, 'hint_update', {
          maskedWord,
          hintsRevealed: this.hintsRevealed,
        });
      }
    }
  }

  public handleGuess(playerId: string, rawText: string): void {
    const player = this.room.players.get(playerId);
    if (!player) return;

    if (this.phase !== 'drawing') {
      this.room.broadcast('chat_message', {
        playerId: player.id,
        playerName: player.name,
        text: rawText,
        type: 'chat',
      });
      return;
    }

    if (player.id === this.currentDrawerId) {
      if (containsTargetWord(rawText, this.currentWord)) {
        this.room.emitToPlayer(player.id, 'chat_message', {
          playerId: 'system',
          playerName: 'System',
          text: 'You cannot type the secret word in chat while drawing.',
          type: 'system',
        });
        return;
      }
      this.broadcastToGuessedAndDrawer({
        playerId: player.id,
        playerName: player.name,
        text: rawText,
        type: 'chat',
        guessedOnly: true,
      });
      return;
    }

    if (player.isSpectator) {
      if (containsTargetWord(rawText, this.currentWord)) {
        return;
      }
      this.broadcastToGuessedAndDrawer({
        playerId: player.id,
        playerName: player.name,
        text: rawText,
        type: 'chat',
        guessedOnly: true,
      });
      return;
    }

    if (player.hasGuessed) {
      if (containsTargetWord(rawText, this.currentWord)) {
        this.room.emitToPlayer(player.id, 'chat_message', {
          playerId: 'system',
          playerName: 'System',
          text: 'You already guessed the word — avoid spoiling it in chat!',
          type: 'system',
        });
        return;
      }
      this.broadcastToGuessedAndDrawer({
        playerId: player.id,
        playerName: player.name,
        text: rawText,
        type: 'chat',
        guessedOnly: true,
      });
      return;
    }

    const match = matchGuess(rawText, this.currentWord);
    const containsWord = containsTargetWord(rawText, this.currentWord);

    if (match === 'exact' || containsWord) {
      player.hasGuessed = true;
      this.guessOrderCount += 1;
      const points = this.scoreService.calculateGuesserPoints(
        this.timeLeft,
        this.room.settings.drawTime,
        this.guessOrderCount
      );
      player.score += points;
      player.scoreThisRound += points;
      this.turnPoints[player.id] = player.scoreThisRound;
      this.guesserPointsEarned.push(points);

      this.room.broadcast('guess_result', {
        correct: true,
        playerId: player.id,
        playerName: player.name,
        points,
      });

      this.room.broadcast('chat_message', {
        playerId: player.id,
        playerName: player.name,
        text: `${player.name} guessed the word!`,
        type: 'correct',
      });

      this.room.emitToPlayer(player.id, 'hint_update', {
        maskedWord: this.currentWord,
        hintsRevealed: this.hintsRevealed,
      });

      this.room.broadcastPlayers();

      if (this.haveAllActiveGuessersGuessed()) {
        this.endTurn('all_guessed');
      }
      return;
    }

    if (match === 'close') {
      this.room.broadcast('chat_message', {
        playerId: player.id,
        playerName: player.name,
        text: rawText,
        type: 'chat',
      });
      this.room.emitToPlayer(player.id, 'chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `"${rawText}" is close!`,
        type: 'close',
      });
      return;
    }

    this.room.broadcast('chat_message', {
      playerId: player.id,
      playerName: player.name,
      text: rawText,
      type: 'chat',
    });
  }

  private broadcastToGuessedAndDrawer(payload: {
    playerId: string;
    playerName: string;
    text: string;
    type: 'chat';
    guessedOnly?: boolean;
  }): void {
    for (const recipient of this.room.players.values()) {
      if (
        recipient.id === this.currentDrawerId ||
        recipient.hasGuessed ||
        recipient.isSpectator
      ) {
        this.room.emitToPlayer(recipient.id, 'chat_message', payload);
      }
    }
  }

  private haveAllActiveGuessersGuessed(): boolean {
    const activeGuessers = Array.from(this.room.players.values()).filter(
      (p) => p.connected && !p.isSpectator && p.id !== this.currentDrawerId
    );
    if (activeGuessers.length === 0) return false;
    return activeGuessers.every((p) => p.hasGuessed);
  }

  public endTurn(reason: 'timeout' | 'all_guessed' | 'drawer_left' = 'timeout'): void {
    if (this.phase !== 'drawing' && this.phase !== 'choosing_word') {
      return;
    }

    this.clearTurnTimers();

    if (this.activeStroke && this.activeStroke.points.length > 0) {
      this.strokes.push(this.activeStroke);
      this.activeStroke = null;
    }

    const revealedWord = this.currentWord || this.wordOptions[0] || '';
    const drawer = this.currentDrawerId
      ? this.room.players.get(this.currentDrawerId)
      : undefined;

    if (drawer && reason !== 'drawer_left' && this.phase === 'drawing') {
      const eligibleGuessers = Array.from(this.room.players.values()).filter(
        (p) => p.id !== drawer.id && !p.isSpectator && (p.connected || p.hasGuessed)
      ).length;

      const drawerPoints = this.scoreService.calculateDrawerPoints(
        this.guesserPointsEarned,
        eligibleGuessers
      );
      if (drawerPoints > 0) {
        drawer.score += drawerPoints;
        drawer.scoreThisRound += drawerPoints;
        this.turnPoints[drawer.id] = drawer.scoreThisRound;
      }
    }

    this.lastRoundWord = revealedWord;
    this.lastRoundStrokes = this.strokes.map((s) => ({
      ...s,
      points: s.points.map((pt) => ({ ...pt })),
    }));

    this.phase = 'round_end';

    const scores: Record<string, number> = {};
    for (const p of this.room.players.values()) {
      scores[p.id] = p.score;
      if (this.turnPoints[p.id] === undefined) {
        this.turnPoints[p.id] = p.scoreThisRound;
      }
    }

    const nextDrawer = this.peekNextDrawerId();
    const roundEndPayload: RoundEndPayload = {
      word: revealedWord,
      scores,
      turnPoints: this.turnPoints,
      nextDrawer,
      strokes: this.lastRoundStrokes,
    };

    this.room.broadcast('round_end', roundEndPayload);
    this.room.broadcastPlayers();

    if (revealedWord) {
      this.room.broadcast('chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `The word was "${revealedWord}".`,
        type: 'system',
      });
    }

    this.roundEndTimer = setTimeout(() => {
      this.roundEndTimer = null;
      this.nextTurnOrRound();
    }, ROUND_END_DELAY_MS);
  }

  private peekNextDrawerId(): string | null {
    for (let i = this.turnIndex + 1; i < this.turnOrder.length; i++) {
      const candidate = this.room.players.get(this.turnOrder[i]);
      if (candidate && candidate.connected && !candidate.isSpectator) {
        return candidate.id;
      }
    }
    if (this.round < this.totalRounds) {
      const nextRoundPlayer = Array.from(this.room.players.values()).find(
        (p) => p.connected && !p.isSpectator
      );
      return nextRoundPlayer ? nextRoundPlayer.id : null;
    }
    return null;
  }

  public nextTurnOrRound(): void {
    if (this.phase === 'game_over' || this.phase === 'lobby') {
      return;
    }

    if (this.getActiveConnectedCount() < 2) {
      this.endGame();
      return;
    }

    this.turnIndex += 1;
    if (this.turnIndex < this.turnOrder.length) {
      this.startTurn();
      return;
    }

    this.advanceRoundOrEnd();
  }

  private advanceRoundOrEnd(): void {
    if (this.round >= this.totalRounds) {
      this.endGame();
      return;
    }

    this.round += 1;
    this.buildTurnOrder();
    this.turnIndex = 0;
    this.startTurn();
  }

  public endGame(): void {
    if (this.phase === 'game_over') return;
    this.clearAllTimers();
    this.phase = 'game_over';
    this.currentDrawerId = null;

    const competitors = Array.from(this.room.players.values()).filter(
      (p) => !p.isSpectator || p.score > 0
    );
    competitors.sort((a, b) => b.score - a.score);

    const leaderboard: LeaderboardEntry[] = [];
    let currentRank = 1;
    for (let i = 0; i < competitors.length; i++) {
      const player = competitors[i];
      if (i > 0 && player.score < competitors[i - 1].score) {
        currentRank = i + 1;
      }
      leaderboard.push({
        id: player.id,
        name: player.name,
        score: player.score,
        avatar: player.avatar,
        rank: currentRank,
      });
    }

    const winners = leaderboard.filter((entry) => entry.rank === 1);
    const payload: GameOverPayload = {
      winner: winners[0] || null,
      winners,
      leaderboard,
    };

    this.room.broadcast('game_over', payload);
    this.broadcastGameState();
  }

  public startStroke(
    playerId: string,
    x: number,
    y: number,
    color: string,
    size: number,
    tool: DrawTool
  ): DrawDataPayload | null {
    if (!this.canDraw(playerId)) return null;
    const clampedPoint = this.clampPoint({ x, y });
    const safeColor = this.sanitizeColor(color);
    const safeSize = Math.min(MAX_BRUSH_SIZE, Math.max(MIN_BRUSH_SIZE, Math.round(size)));

    if (tool === 'fill') {
      const stroke: Stroke = {
        id: randomUUID(),
        color: safeColor,
        size: safeSize,
        tool: 'fill',
        points: [clampedPoint],
      };
      this.addStroke(stroke);
      return {
        type: 'fill',
        strokeId: stroke.id,
        x: clampedPoint.x,
        y: clampedPoint.y,
        color: safeColor,
      };
    }

    const stroke: Stroke = {
      id: randomUUID(),
      color: tool === 'eraser' ? '#FFFFFF' : safeColor,
      size: safeSize,
      tool,
      points: [clampedPoint],
    };
    this.activeStroke = stroke;

    return {
      type: 'start',
      strokeId: stroke.id,
      x: clampedPoint.x,
      y: clampedPoint.y,
      color: stroke.color,
      size: stroke.size,
      tool: stroke.tool,
    };
  }

  public appendStrokePoints(playerId: string, points: Point[]): DrawDataPayload | null {
    if (!this.canDraw(playerId) || !this.activeStroke) return null;
    const cleaned = points.slice(0, 64).map((p) => this.clampPoint(p));
    if (cleaned.length === 0) return null;

    this.activeStroke.points.push(...cleaned);
    return {
      type: 'move',
      strokeId: this.activeStroke.id,
      points: cleaned,
    };
  }

  public endStroke(playerId: string): DrawDataPayload | null {
    if (!this.canDraw(playerId) || !this.activeStroke) return null;
    const finished = this.activeStroke;
    this.activeStroke = null;
    this.addStroke(finished);
    return {
      type: 'end',
      strokeId: finished.id,
    };
  }

  public addStroke(stroke: Stroke): void {
    this.strokes.push(stroke);
  }

  public undoStroke(playerId: string): boolean {
    if (!this.canDraw(playerId)) return false;
    if (this.activeStroke) {
      this.activeStroke = null;
      this.room.broadcast('canvas_state', { strokes: this.strokes });
      return true;
    }
    if (this.strokes.length === 0) return false;
    this.strokes.pop();
    this.room.broadcast('canvas_state', { strokes: this.strokes });
    return true;
  }

  public clearCanvas(playerId: string): boolean {
    if (!this.canDraw(playerId)) return false;
    this.activeStroke = null;
    this.strokes = [];
    this.room.broadcast('canvas_state', { strokes: [] });
    return true;
  }

  public getAllStrokes(): Stroke[] {
    if (this.activeStroke) {
      return [...this.strokes, this.activeStroke];
    }
    return this.strokes;
  }

  public handlePlayerDisconnect(playerId: string): void {
    if (this.phase === 'game_over' || this.phase === 'lobby') return;

    const wasDrawer = this.currentDrawerId === playerId;
    this.turnOrder = this.turnOrder.filter((id, idx) => idx <= this.turnIndex || id !== playerId);

    if (wasDrawer && (this.phase === 'choosing_word' || this.phase === 'drawing')) {
      const player = this.room.players.get(playerId);
      this.room.broadcast('chat_message', {
        playerId: 'system',
        playerName: 'System',
        text: `${player?.name || 'Drawer'} disconnected. Ending turn.`,
        type: 'system',
      });
      this.endTurn('drawer_left');
      return;
    }

    if (this.phase === 'drawing' && this.haveAllActiveGuessersGuessed()) {
      this.endTurn('all_guessed');
      return;
    }

    this.scheduleLowPlayerCheck();
  }

  public handlePlayerRemoved(playerId: string): void {
    if (this.phase === 'game_over' || this.phase === 'lobby') return;

    this.turnOrder = this.turnOrder.filter((id, idx) => idx <= this.turnIndex || id !== playerId);

    if (this.currentDrawerId === playerId && (this.phase === 'choosing_word' || this.phase === 'drawing')) {
      this.endTurn('drawer_left');
      if (this.getActiveConnectedCount() < 2) {
        this.endGame();
      }
      return;
    }

    if (this.getActiveConnectedCount() < 2) {
      this.endGame();
      return;
    }

    if (this.phase === 'drawing' && this.haveAllActiveGuessersGuessed()) {
      this.endTurn('all_guessed');
    }
  }

  public handlePlayerReconnected(oldId: string, newId: string): void {
    this.clearLowPlayerTimer();
    if (this.currentDrawerId === oldId) {
      this.currentDrawerId = newId;
    }
    this.turnOrder = this.turnOrder.map((id) => (id === oldId ? newId : id));
    if (this.turnPoints[oldId] !== undefined) {
      this.turnPoints[newId] = this.turnPoints[oldId];
      delete this.turnPoints[oldId];
    }
  }

  private scheduleLowPlayerCheck(): void {
    this.clearLowPlayerTimer();
    if (this.getActiveConnectedCount() >= 2) return;

    this.lowPlayerTimer = setTimeout(() => {
      this.lowPlayerTimer = null;
      if (
        this.phase !== 'lobby' &&
        this.phase !== 'game_over' &&
        this.getActiveConnectedCount() < 2
      ) {
        this.endGame();
      }
    }, 5000);
  }

  private getActiveConnectedCount(): number {
    return Array.from(this.room.players.values()).filter(
      (p) => p.connected && !p.isSpectator
    ).length;
  }

  private canDraw(playerId: string): boolean {
    return this.phase === 'drawing' && this.currentDrawerId === playerId;
  }

  private clampPoint(pt: Point): Point {
    const x = Number.isFinite(pt.x) ? Math.max(0, Math.min(CANVAS_WIDTH, pt.x)) : 0;
    const y = Number.isFinite(pt.y) ? Math.max(0, Math.min(CANVAS_HEIGHT, pt.y)) : 0;
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  }

  private sanitizeColor(color: string): string {
    if (typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color)) {
      return color;
    }
    return '#000000';
  }

  public getStateFor(playerId: string): GameStatePayload {
    const player = this.room.players.get(playerId);
    const isDrawer = playerId === this.currentDrawerId;
    const canSeeWord = isDrawer || Boolean(player?.hasGuessed) || this.phase === 'round_end';

    const maskedWord = this.currentWord
      ? canSeeWord
        ? this.currentWord
        : this.hintService.buildMaskedWord(
            this.currentWord,
            this.revealedIndices,
            this.room.settings.wordMode
          )
      : '';

    const state: GameStatePayload = {
      roomId: this.room.roomId,
      hostId: this.room.hostId,
      settings: this.room.settings,
      phase: this.phase,
      round: this.round,
      totalRounds: this.totalRounds,
      drawerId: this.currentDrawerId,
      maskedWord,
      wordLength: this.currentWord ? this.hintService.getWordLength(this.currentWord) : 0,
      timeLeft: this.timeLeft,
      players: this.room.getPublicPlayers(),
      hintsRevealed: this.hintsRevealed,
      strokes: this.getAllStrokes(),
      turnPoints: this.turnPoints,
      lastRoundWord: this.lastRoundWord || undefined,
      lastRoundStrokes: this.lastRoundStrokes.length > 0 ? this.lastRoundStrokes : undefined,
    };

    if (isDrawer && this.phase === 'choosing_word') {
      state.wordOptions = this.wordOptions;
    }

    if (isDrawer && this.currentWord) {
      state.word = this.currentWord;
    }

    return state;
  }

  public broadcastGameState(): void {
    for (const player of this.room.players.values()) {
      this.room.emitToPlayer(player.id, 'game_state', this.getStateFor(player.id));
    }
  }

  private clearChoiceTimer(): void {
    if (this.choiceTimer) {
      clearInterval(this.choiceTimer);
      this.choiceTimer = null;
    }
  }

  private clearDrawTimer(): void {
    if (this.drawTimer) {
      clearInterval(this.drawTimer);
      this.drawTimer = null;
    }
  }

  private clearRoundEndTimer(): void {
    if (this.roundEndTimer) {
      clearTimeout(this.roundEndTimer);
      this.roundEndTimer = null;
    }
  }

  private clearLowPlayerTimer(): void {
    if (this.lowPlayerTimer) {
      clearTimeout(this.lowPlayerTimer);
      this.lowPlayerTimer = null;
    }
  }

  private clearTurnTimers(): void {
    this.clearChoiceTimer();
    this.clearDrawTimer();
    this.clearRoundEndTimer();
  }

  public cleanup(): void {
    this.clearAllTimers();
  }

  private clearAllTimers(): void {
    this.clearTurnTimers();
    this.clearLowPlayerTimer();
  }
}
