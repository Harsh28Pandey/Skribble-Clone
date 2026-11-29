import { WordMode } from '../types';

export class HintService {
  public getRevealableIndices(word: string): number[] {
    const indices: number[] = [];
    for (let i = 0; i < word.length; i++) {
      if (/[\p{L}\p{N}]/u.test(word[i])) {
        indices.push(i);
      }
    }
    return indices;
  }

  public getWordLength(word: string): number {
    return this.getRevealableIndices(word).length;
  }

  public buildMaskedWord(
    word: string,
    revealedIndices: Set<number>,
    wordMode: WordMode
  ): string {
    if (!word) return '';
    if (wordMode === 'hidden') {
      return '?';
    }

    let result = '';
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      if (!/[\p{L}\p{N}]/u.test(ch)) {
        result += ch;
      } else if (revealedIndices.has(i)) {
        result += ch;
      } else {
        result += '_';
      }
    }
    return result;
  }

  public getHintTriggerTimesLeft(
    drawTime: number,
    requestedHints: number,
    word: string,
    wordMode: WordMode
  ): number[] {
    if (wordMode === 'hidden' || requestedHints <= 0 || drawTime <= 2) {
      return [];
    }

    const revealableCount = this.getRevealableIndices(word).length;
    const maxAllowed = Math.max(0, revealableCount - 1);
    const hintCount = Math.min(requestedHints, maxAllowed);
    if (hintCount <= 0) {
      return [];
    }

    const timesLeft: number[] = [];
    const seen = new Set<number>();

    for (let i = 1; i <= hintCount; i++) {
      const elapsed = Math.round((drawTime * i) / (hintCount + 1));
      const timeLeft = Math.max(1, Math.min(drawTime - 1, drawTime - elapsed));
      if (!seen.has(timeLeft)) {
        seen.add(timeLeft);
        timesLeft.push(timeLeft);
      }
    }

    return timesLeft;
  }

  public revealRandomLetter(word: string, revealedIndices: Set<number>): boolean {
    const revealable = this.getRevealableIndices(word);
    const maxAllowed = Math.max(0, revealable.length - 1);
    if (revealedIndices.size >= maxAllowed) {
      return false;
    }

    const candidates = revealable.filter((idx) => !revealedIndices.has(idx));
    if (candidates.length === 0) {
      return false;
    }

    const chosenIdx = candidates[Math.floor(Math.random() * candidates.length)];
    revealedIndices.add(chosenIdx);
    return true;
  }
}
