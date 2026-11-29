import { describe, expect, it } from 'vitest';
import {
  containsTargetWord,
  levenshteinDistance,
  matchGuess,
  normalizeGuessText,
} from '../utils/matchGuess';

describe('matchGuess utility', () => {
  it('normalizes whitespace, casing, and surrounding punctuation', () => {
    expect(normalizeGuessText('  Hello   WORLD!! ')).toBe('hello world');
    expect(normalizeGuessText('...Pizza   Rocket??')).toBe('pizza rocket');
  });

  it('matches exact words across casing, spacing, and punctuation variants', () => {
    expect(matchGuess('apple', 'apple')).toBe('exact');
    expect(matchGuess('  APPLE! ', 'apple')).toBe('exact');
    expect(matchGuess('  pizza   rocket!! ', 'Pizza Rocket')).toBe('exact');
    expect(matchGuess('volcan', 'volcán')).toBe('exact');
    expect(matchGuess('chateau', 'château')).toBe('exact');
    expect(matchGuess('fussball', 'fußball')).toBe('exact');
  });

  it('detects close guesses at edit distance 1 for words >= 5 characters', () => {
    expect(levenshteinDistance('aple', 'apple')).toBe(1);
    expect(matchGuess('aple', 'apple')).toBe('close');
    expect(matchGuess('appl', 'apple')).toBe('close');
    expect(matchGuess('appple', 'apple')).toBe('close');
    expect(matchGuess('appla', 'apple')).toBe('close');
  });

  it('does not mark short words (< 5 letters) as close', () => {
    expect(matchGuess('ca', 'cat')).toBe('miss');
    expect(matchGuess('car', 'cat')).toBe('miss');
  });

  it('returns miss for unrelated or empty inputs', () => {
    expect(matchGuess('', 'elephant')).toBe('miss');
    expect(matchGuess('banana', 'elephant')).toBe('miss');
    expect(matchGuess('aples', 'apple')).toBe('miss');
  });

  it('detects when a chat message contains the target word as a whole word', () => {
    expect(containsTargetWord('I think it is a cat!', 'cat')).toBe(true);
    expect(containsTargetWord('Is it Pizza Rocket?', 'Pizza Rocket')).toBe(true);
    expect(containsTargetWord('caterpillar', 'cat')).toBe(false);
    expect(containsTargetWord('something else', 'apple')).toBe(false);
  });
});
