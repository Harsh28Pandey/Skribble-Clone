import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Server } from 'socket.io';
import { DEFAULT_AVATARS, DEFAULT_SETTINGS } from '../config';
import { Game } from '../models/Game';
import { Player } from '../models/Player';
import { Room } from '../models/Room';
import { HintService } from '../services/HintService';
import { ScoreService } from '../services/ScoreService';
import { WordService } from '../services/WordService';

function createMockIo() {
  const emitted: Array<{ target: string; event: string; data: unknown }> = [];
  const io = {
    to(target: string) {
      return {
        emit(event: string, data: unknown) {
          emitted.push({ target, event, data });
        },
        except() {
          return {
            emit(event: string, data: unknown) {
              emitted.push({ target, event, data });
            },
          };
        },
      };
    },
  } as unknown as Server;

  return { io, emitted };
}

describe('Game state machine, hints, scoring, and rotation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rotates every player across all rounds, reveals hints on schedule, and ends with leaderboard', () => {
    const { io, emitted } = createMockIo();
    const room = new Room(
      'TEST99',
      'p1',
      {
        ...DEFAULT_SETTINGS,
        rounds: 2,
        drawTime: 30,
        wordCount: 3,
        hints: 2,
      },
      io
    );
    const p1 = new Player('p1', 'Alice', DEFAULT_AVATARS[0], true);
    const p2 = new Player('p2', 'Bob', DEFAULT_AVATARS[1], false);
    p2.isReady = true;
    room.addPlayer(p1);
    room.addPlayer(p2);

    const game = new Game(
      room,
      new WordService(),
      new ScoreService(),
      new HintService()
    );
    room.game = game;
    game.start();

    expect(game.phase).toBe('choosing_word');
    expect(game.round).toBe(1);
    expect(game.currentDrawerId).toBe('p1');

    game.chooseWord('p1', game.wordOptions[0]);
    expect(game.phase).toBe('drawing');
    const firstWord = game.currentWord;

    vi.advanceTimersByTime(22_000);
    const hintEvents = emitted.filter((e) => e.event === 'hint_update');
    expect(hintEvents.length).toBeGreaterThanOrEqual(1);

    game.handleGuess('p2', firstWord);
    expect(game.phase).toBe('round_end');
    expect(p2.score).toBeGreaterThan(100);
    expect(p1.score).toBeGreaterThan(0);

    vi.advanceTimersByTime(5_000);
    expect(game.phase).toBe('choosing_word');
    expect(game.round).toBe(1);
    expect(game.currentDrawerId).toBe('p2');

    vi.advanceTimersByTime(15_000);
    expect(game.phase).toBe('drawing');

    game.handleGuess('p1', game.currentWord);
    expect(game.phase).toBe('round_end');
    vi.advanceTimersByTime(5_000);

    expect(game.round).toBe(2);
    expect(game.currentDrawerId).toBe('p1');
    game.chooseWord('p1', game.wordOptions[0]);
    game.handleGuess('p2', game.currentWord);
    vi.advanceTimersByTime(5_000);

    expect(game.round).toBe(2);
    expect(game.currentDrawerId).toBe('p2');
    game.chooseWord('p2', game.wordOptions[0]);
    game.handleGuess('p1', game.currentWord);
    vi.advanceTimersByTime(5_000);

    expect(game.phase).toBe('game_over');
    const gameOverEvent = emitted.find((e) => e.event === 'game_over');
    expect(gameOverEvent).toBeDefined();
    game.cleanup();
  });

  it('supports hidden and combination word modes accurately', () => {
    const hintService = new HintService();
    const wordService = new WordService();

    const comboOptions = wordService.getWordOptions(3, new Set(), 'combination', '');
    expect(comboOptions).toHaveLength(3);
    for (const option of comboOptions) {
      expect(option).toContain(' ');
    }

    const comboMasked = hintService.buildMaskedWord(
      'Pizza Rocket',
      new Set(),
      'combination'
    );
    expect(comboMasked).toBe('_____ ______');

    const hiddenMasked = hintService.buildMaskedWord(
      'elephant',
      new Set([0, 1]),
      'hidden'
    );
    expect(hiddenMasked).toBe('?');
    expect(
      hintService.getHintTriggerTimesLeft(80, 2, 'elephant', 'hidden')
    ).toEqual([]);
  });

  it('supports multi-language word banks and category filtering', () => {
    const wordService = new WordService();

    const spanishFood = wordService.getWordOptions(
      5,
      new Set(),
      'normal',
      '',
      'es',
      ['food']
    );
    expect(spanishFood).toHaveLength(5);
    expect(
      spanishFood.every((w) =>
        [
          'pizza', 'hamburguesa', 'espagueti', 'sushi', 'cruasan', 'pina', 'sandia', 'aguacate',
          'panqueques', 'dona', 'helado', 'palomitas', 'taco', 'burrito', 'sandwich', 'queso',
          'brocoli', 'zanahoria', 'berenjena', 'hongo', 'fresa', 'platano', 'cereza', 'coco',
          'uvas', 'limon', 'naranja', 'durazno', 'chocolate', 'galleta', 'ensalada', 'pastel',
        ].includes(w)
      )
    ).toBe(true);

    const hindiAnimals = wordService.getWordOptions(
      3,
      new Set(),
      'normal',
      '',
      'hi',
      ['animals']
    );
    expect(hindiAnimals).toHaveLength(3);
  });
});
