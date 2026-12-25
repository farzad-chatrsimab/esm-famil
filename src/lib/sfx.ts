/**
 * Lightweight 8-bit chiptune sound effect synthesizer built on Web Audio API.
 * Zero external audio files required.
 */

class RetroSfxEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.click();
    }
    return this.muted;
  }

  private tone(
    freq: number,
    durationSec: number,
    wave: OscillatorType = 'square',
    gainPeak = 0.08,
    delaySec = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  click(): void {
    this.tone(580, 0.055, 'square', 0.06, 0, 760);
  }

  tabSwitch(): void {
    this.tone(460, 0.05, 'triangle', 0.065, 0, 690);
  }

  avatarHop(variant = 0): void {
    const base = 420 + (variant % 8) * 48;
    this.tone(base, 0.075, 'square', 0.065, 0, base * 1.48);
    this.tone(base * 1.5, 0.06, 'triangle', 0.05, 0.065);
  }

  categoryToggle(active: boolean): void {
    if (active) {
      this.tone(520, 0.055, 'square', 0.055, 0, 780);
    } else {
      this.tone(480, 0.055, 'triangle', 0.055, 0, 310);
    }
  }

  /** Crisp 8-bit coin/tile lock when a player fills a category in realtime */
  categoryFilled(categoryIndex: number, isFirstInRoom: boolean): void {
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
    const base = scale[categoryIndex % scale.length];
    if (isFirstInRoom) {
      // Bright sparkling double-coin arpeggio for FIRST player to crack a category!
      this.tone(base, 0.065, 'square', 0.075, 0);
      this.tone(base * 1.25, 0.065, 'square', 0.075, 0.055);
      this.tone(base * 1.5, 0.14, 'square', 0.085, 0.11);
    } else {
      // Snappy tile-lock blip
      this.tone(base, 0.055, 'triangle', 0.08, 0, base * 1.25);
      this.tone(base * 1.25, 0.075, 'square', 0.055, 0.045);
    }
  }

  /** Subtle retro undo pip when a player clears a previously filled category */
  categoryCleared(): void {
    this.tone(420, 0.06, 'triangle', 0.045, 0, 280);
  }

  /** Rising 8-bit power-up arpeggio for hot typing streaks */
  streakPowerup(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      this.tone(f, 0.065, 'square', 0.065, idx * 0.042);
    });
  }

  /** Joyful completion fanfare when a player fills every category on their sheet */
  sheetComplete(): void {
    this.tone(587.33, 0.075, 'square', 0.08, 0);
    this.tone(739.99, 0.075, 'square', 0.08, 0.07);
    this.tone(880, 0.075, 'square', 0.08, 0.14);
    this.tone(1174.66, 0.24, 'square', 0.095, 0.21);
  }

  /** Punchy laser-ready alert the moment the 15-second STOP! buzzer arms */
  stopArmed(): void {
    this.tone(440, 0.07, 'sawtooth', 0.075, 0, 880);
    this.tone(880, 0.12, 'square', 0.08, 0.08, 1174.66);
  }

  /** Subtle valid-letter confirmation coin blip on the player's phone */
  fieldValid(): void {
    this.tone(740, 0.05, 'triangle', 0.055, 0, 987.77);
  }

  join(): void {
    this.tone(523.25, 0.08, 'square', 0.07, 0);
    this.tone(659.25, 0.08, 'square', 0.07, 0.07);
    this.tone(783.99, 0.08, 'square', 0.07, 0.14);
    this.tone(1046.5, 0.18, 'square', 0.08, 0.21);
  }

  wheelTick(step: number): void {
    const base = 300 + (step % 8) * 52 + step * 8;
    this.tone(base, 0.045, 'triangle', 0.085);
    this.tone(base * 0.5, 0.03, 'square', 0.035);
  }

  letterLock(): void {
    this.tone(392, 0.08, 'square', 0.08, 0);
    this.tone(523.25, 0.08, 'square', 0.08, 0.07);
    this.tone(659.25, 0.08, 'square', 0.08, 0.14);
    this.tone(783.99, 0.12, 'square', 0.09, 0.21);
    this.tone(1046.5, 0.28, 'square', 0.1, 0.31);
  }

  confettiPop(): void {
    const notes = [659.25, 880, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, idx) => {
      this.tone(n, 0.07, 'square', 0.055, idx * 0.045);
    });
  }

  timerTick(urgent: boolean): void {
    if (urgent) {
      this.tone(880, 0.06, 'square', 0.08);
      this.tone(1174.66, 0.06, 'square', 0.06, 0.07);
    } else {
      this.tone(440, 0.04, 'triangle', 0.045);
    }
  }

  stopSiren(): void {
    this.tone(780, 0.13, 'sawtooth', 0.1, 0, 460);
    this.tone(780, 0.13, 'sawtooth', 0.1, 0.15, 460);
    this.tone(920, 0.28, 'square', 0.11, 0.3, 300);
  }

  gavel(): void {
    this.tone(190, 0.12, 'sawtooth', 0.12, 0, 75);
    this.tone(150, 0.15, 'square', 0.12, 0.14, 62);
    this.tone(620, 0.11, 'square', 0.08, 0.29);
    this.tone(820, 0.14, 'square', 0.07, 0.39);
  }

  voteBlip(accepted: boolean): void {
    if (accepted) {
      this.tone(520, 0.07, 'square', 0.07, 0, 820);
    } else {
      this.tone(380, 0.09, 'square', 0.07, 0, 210);
    }
  }

  scoreChime(points: 0 | 5 | 10 | 15): void {
    if (points === 15) {
      this.tone(587.33, 0.08, 'square', 0.08, 0);
      this.tone(783.99, 0.08, 'square', 0.08, 0.07);
      this.tone(987.77, 0.08, 'square', 0.08, 0.14);
      this.tone(1174.66, 0.25, 'square', 0.09, 0.21);
    } else if (points === 10) {
      this.tone(987.77, 0.07, 'square', 0.07, 0);
      this.tone(1318.51, 0.18, 'square', 0.08, 0.07);
    } else if (points === 5) {
      this.tone(659.25, 0.09, 'triangle', 0.08, 0);
      this.tone(783.99, 0.12, 'triangle', 0.08, 0.08);
    } else {
      this.tone(260, 0.14, 'sawtooth', 0.06, 0, 165);
    }
  }

  victory(): void {
    const notes: Array<[number, number, number]> = [
      [523.25, 0.1, 0],
      [659.25, 0.1, 0.11],
      [783.99, 0.1, 0.22],
      [1046.5, 0.2, 0.33],
      [783.99, 0.1, 0.56],
      [1046.5, 0.16, 0.67],
      [1318.51, 0.42, 0.84],
    ];
    for (const [f, d, t] of notes) {
      this.tone(f, d, 'square', 0.085, t);
    }
  }
}

export const sfx = new RetroSfxEngine();
