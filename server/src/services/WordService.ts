import { ALL_WORD_CATEGORIES } from '../config';
import wordsJson from '../data/words.json';
import wordsLocalesJson from '../data/words-locales.json';
import { WordCategory, WordLanguage, WordMode } from '../types';
import { parseCustomWords } from '../utils/sanitize';

type WordCategories = Record<string, string[]>;
type LocaleWordBanks = Record<string, WordCategories>;

export class WordService {
  private readonly banks: Record<WordLanguage, WordCategories>;

  constructor() {
    const locales = wordsLocalesJson as LocaleWordBanks;
    this.banks = {
      en: wordsJson as WordCategories,
      es: locales.es || {},
      fr: locales.fr || {},
      de: locales.de || {},
      hi: locales.hi || {},
    };
  }

  public getCategories(): string[] {
    return [...ALL_WORD_CATEGORIES];
  }

  public getWordOptions(
    count: number,
    usedWords: Set<string>,
    wordMode: WordMode,
    customWordsRaw = '',
    language: WordLanguage = 'en',
    categories: WordCategory[] = ALL_WORD_CATEGORIES
  ): string[] {
    const customList = parseCustomWords(customWordsRaw);
    const pool = this.buildPool(customList, language, categories);

    if (wordMode === 'combination') {
      return this.pickCombinations(count, pool, usedWords);
    }

    return this.pickSingles(count, pool, usedWords, customList);
  }

  private buildPool(
    customList: string[],
    language: WordLanguage,
    categories: WordCategory[]
  ): string[] {
    const seen = new Set<string>();
    const combined: string[] = [];

    for (const word of customList) {
      const key = word.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(word);
      }
    }

    const bank = this.banks[language] || this.banks.en;
    const selectedCategories =
      categories.length > 0 ? categories : ALL_WORD_CATEGORIES;

    for (const category of selectedCategories) {
      const list = bank[category] || [];
      for (const word of list) {
        const clean = word.trim();
        const key = clean.toLowerCase();
        if (clean && !seen.has(key)) {
          seen.add(key);
          combined.push(clean);
        }
      }
    }

    if (combined.length === 0) {
      for (const list of Object.values(this.banks.en)) {
        for (const word of list) {
          const clean = word.trim();
          const key = clean.toLowerCase();
          if (clean && !seen.has(key)) {
            seen.add(key);
            combined.push(clean);
          }
        }
      }
    }

    return combined;
  }

  private pickSingles(
    count: number,
    pool: string[],
    usedWords: Set<string>,
    customList: string[]
  ): string[] {
    let available = pool.filter((w) => !usedWords.has(w.toLowerCase()));
    if (available.length < count) {
      usedWords.clear();
      available = [...pool];
    }

    const customSet = new Set(customList.map((w) => w.toLowerCase()));
    const unusedCustom = available.filter((w) => customSet.has(w.toLowerCase()));
    const unusedStandard = available.filter((w) => !customSet.has(w.toLowerCase()));

    this.shuffle(unusedCustom);
    this.shuffle(unusedStandard);

    const chosen: string[] = [];
    if (unusedCustom.length > 0) {
      const customTake = Math.min(unusedCustom.length, Math.max(1, Math.ceil(count / 2)));
      chosen.push(...unusedCustom.slice(0, customTake));
    }

    for (const word of unusedStandard) {
      if (chosen.length >= count) break;
      chosen.push(word);
    }

    for (const word of unusedCustom) {
      if (chosen.length >= count) break;
      if (!chosen.includes(word)) {
        chosen.push(word);
      }
    }

    this.shuffle(chosen);
    return chosen.slice(0, count);
  }

  private pickCombinations(
    count: number,
    pool: string[],
    usedWords: Set<string>
  ): string[] {
    const singleTokenPool = pool.filter((w) => !w.includes(' '));
    const source = singleTokenPool.length >= 4 ? singleTokenPool : pool;
    const chosen: string[] = [];
    const chosenLower = new Set<string>();

    for (let attempt = 0; attempt < 200 && chosen.length < count; attempt++) {
      const first = source[Math.floor(Math.random() * source.length)];
      const second = source[Math.floor(Math.random() * source.length)];
      if (first.toLowerCase() === second.toLowerCase()) continue;

      const pair = `${this.capitalize(first)} ${this.capitalize(second)}`;
      const key = pair.toLowerCase();
      if (!usedWords.has(key) && !chosenLower.has(key)) {
        chosen.push(pair);
        chosenLower.add(key);
      }
    }

    if (chosen.length < count) {
      usedWords.clear();
      while (chosen.length < count) {
        const first = source[Math.floor(Math.random() * source.length)];
        const second = source[Math.floor(Math.random() * source.length)];
        if (first.toLowerCase() === second.toLowerCase()) continue;
        const pair = `${this.capitalize(first)} ${this.capitalize(second)}`;
        const key = pair.toLowerCase();
        if (!chosenLower.has(key)) {
          chosen.push(pair);
          chosenLower.add(key);
        }
      }
    }

    return chosen;
  }

  private capitalize(word: string): string {
    if (!word) return word;
    return word[0].toUpperCase() + word.slice(1);
  }

  private shuffle<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }
}
