class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap(): void {
    this.playTone(540, 0.045, 'triangle', 0.045);
  }

  public higher(): void {
    this.playTone(392, 0.09, 'sine', 0.06, 0);
    this.playTone(523.25, 0.11, 'sine', 0.06, 0.06);
  }

  public lower(): void {
    this.playTone(523.25, 0.09, 'sine', 0.06, 0);
    this.playTone(392, 0.11, 'sine', 0.06, 0.06);
  }

  public correct(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.07, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.07, 0.07);
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.075, idx * 0.075);
    });
  }

  public wrong(): void {
    this.playTone(220, 0.12, 'sawtooth', 0.04, 0);
    this.playTone(185, 0.18, 'sawtooth', 0.04, 0.08);
  }

  public hint(): void {
    this.playTone(740, 0.08, 'sine', 0.05, 0);
    this.playTone(880, 0.12, 'sine', 0.05, 0.06);
  }
}

export const sound = new SoundEngine();
