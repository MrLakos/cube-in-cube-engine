class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this.tone(240, 520, 0.14, 'triangle', 0.13);
  }

  playDoubleJump() {
    this.tone(360, 740, 0.16, 'sine', 0.14);
  }

  playJetpack() {
    this.tone(130, 95, 0.09, 'sawtooth', 0.05);
  }

  playCoin() {
    this.tone(784, 988, 0.08, 'sine', 0.12);
    this.tone(988, 1318, 0.14, 'sine', 0.11, 0.07);
  }

  playStar() {
    this.tone(523, 659, 0.08, 'triangle', 0.13);
    this.tone(659, 1046, 0.18, 'triangle', 0.13, 0.07);
  }

  playSpring() {
    this.tone(180, 680, 0.22, 'sine', 0.15);
  }

  playPortal() {
    this.tone(620, 260, 0.18, 'sine', 0.12);
    this.tone(320, 820, 0.2, 'triangle', 0.11, 0.08);
  }

  playDoor() {
    this.tone(330, 495, 0.14, 'triangle', 0.13);
    this.tone(495, 660, 0.18, 'sine', 0.12, 0.09);
  }

  playLaser() {
    this.tone(880, 220, 0.12, 'sawtooth', 0.09);
  }

  playHurt() {
    this.tone(220, 90, 0.22, 'sawtooth', 0.13);
  }

  playSnap() {
    this.tone(420, 620, 0.06, 'triangle', 0.1);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.18, 'triangle', 0.14, i * 0.09);
    });
  }

  playUnlock() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.2, 'sine', 0.14, i * 0.08);
    });
  }
}

export const sound = new SoundEngine();
