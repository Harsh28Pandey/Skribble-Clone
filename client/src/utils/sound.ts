class SoundManager {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delaySec = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const startTime = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.02);
    } catch {
      return;
    }
  }

  public playCorrectGuess(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.18, 'triangle', 0.09, 0.09);
  }

  public playRoundStart(): void {
    this.playTone(440, 0.1, 'sine', 0.06, 0);
    this.playTone(554.37, 0.14, 'sine', 0.06, 0.08);
  }

  public playTick(): void {
    this.playTone(880, 0.05, 'sine', 0.035, 0);
  }

  public playGameOver(): void {
    this.playTone(523.25, 0.15, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.15, 'triangle', 0.08, 0.11);
    this.playTone(783.99, 0.25, 'triangle', 0.09, 0.22);
    this.playTone(1046.5, 0.35, 'triangle', 0.09, 0.34);
  }
}

export const soundManager = new SoundManager();
