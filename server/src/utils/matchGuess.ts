export type GuessMatchResult = 'exact' | 'close' | 'miss';

function foldAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ß/g, 'ss')
    .normalize('NFC');
}

export function normalizeGuessText(input: string): string {
  return foldAccents(input)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

export function matchGuess(guess: string, target: string): GuessMatchResult {
  const normalizedGuess = normalizeGuessText(guess);
  const normalizedTarget = normalizeGuessText(target);

  if (!normalizedGuess || !normalizedTarget) {
    return 'miss';
  }

  if (normalizedGuess === normalizedTarget) {
    return 'exact';
  }

  if (normalizedTarget.length >= 5) {
    if (Math.abs(normalizedGuess.length - normalizedTarget.length) <= 1) {
      if (levenshteinDistance(normalizedGuess, normalizedTarget) === 1) {
        return 'close';
      }
    }
  }

  return 'miss';
}

export function containsTargetWord(message: string, target: string): boolean {
  const normalizedTarget = normalizeGuessText(target);
  if (!normalizedTarget) {
    return false;
  }

  const normalizedMessage = foldAccents(message)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalizedMessage) {
    return false;
  }

  if (normalizedMessage === normalizedTarget) {
    return true;
  }

  const cleanTarget = normalizedTarget
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`);
  return pattern.test(normalizedMessage);
}
