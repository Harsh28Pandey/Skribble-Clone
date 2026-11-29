export class ScoreService {
  public calculateGuesserPoints(
    timeLeft: number,
    drawTime: number,
    guessOrder: number
  ): number {
    const safeRatio = drawTime > 0 ? Math.max(0, Math.min(1, timeLeft / drawTime)) : 0;
    const basePoints = 100 + Math.round(400 * safeRatio);
    const orderBonus = guessOrder === 1 ? 50 : guessOrder === 2 ? 25 : 0;
    return basePoints + orderBonus;
  }

  public calculateDrawerPoints(
    guesserPointsList: number[],
    totalGuessers: number
  ): number {
    if (guesserPointsList.length === 0 || totalGuessers <= 0) {
      return 0;
    }

    const totalGuesserPoints = guesserPointsList.reduce((sum, pts) => sum + pts, 0);
    const averageGuesserPoints = totalGuesserPoints / guesserPointsList.length;
    const guessRatio = Math.min(1, guesserPointsList.length / totalGuessers);
    const baseDrawerPoints = Math.round(averageGuesserPoints * 0.5 * guessRatio);
    const allGuessedBonus = guesserPointsList.length >= totalGuessers ? 50 : 0;

    return baseDrawerPoints + allGuessedBonus;
  }
}
