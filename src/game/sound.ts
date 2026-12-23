/**
 * Game sound engine:
 * - Synthesizes light flap/score/victory cues via Web Audio API
 * - Plays the user's custom uploaded MP3 audio file on Game Over
 */
const GAME_OVER_AUDIO_URL = '/assets/aistudio/video_2026-12-23_15-13-59.mp3';
const MUTE_STORAGE_KEY = 'chicken_bird_muted_v2';

function readMuted(): boolean {
  try { return localStorage.getItem(MUTE_STORAGE_KEY) === 'true'; } catch { return false; }
}

class GameSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = readMuted();
  private gameOverAudio: HTMLAudioElement | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try { localStorage.setItem(MUTE_STORAGE_KEY, String(muted)); } catch {}
    if (this.gameOverAudio) {
      this.gameOverAudio.muted = muted;
      if (muted) {
        this.gameOverAudio.pause();
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.gameOverAudio) {
      this.gameOverAudio = new Audio(GAME_OVER_AUDIO_URL);
      this.gameOverAudio.preload = 'auto';
      this.gameOverAudio.muted = this.muted;
    }
  }

  public stopGameOverAudio(): void {
    if (this.gameOverAudio) {
      this.gameOverAudio.pause();
      this.gameOverAudio.currentTime = 0;
    }
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playFlap(): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playScore(combo = 0): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const base = 523.25 + Math.min(combo, 12) * 22;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.setValueAtTime(base * 1.25, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playHit(): void {
    if (this.muted) return;
    if (!this.gameOverAudio) {
      this.gameOverAudio = new Audio(GAME_OVER_AUDIO_URL);
      this.gameOverAudio.preload = 'auto';
    }
    this.gameOverAudio.muted = this.muted;
    this.gameOverAudio.pause();
    this.gameOverAudio.currentTime = 0;
    void this.gameOverAudio.play().catch(() => {});
  }

  public playVictory(): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }
}

export const soundEngine = new GameSoundEngine();
