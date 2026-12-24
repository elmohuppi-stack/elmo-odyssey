import type { AudioConfig } from '../data/audioData';

/** Wie weit im Voraus geplant wird (s). Der Timer läuft seltener als das. */
const LOOKAHEAD_SECONDS = 0.3;
const TICK_MS = 100;

type MusicConfig = AudioConfig['music'];

/**
 * Endlose kleine Melodie: eine Oberstimme und ein Bass, Schritt für Schritt aus `audio.json`.
 * Plant mit einem Vorlauf auf der Uhr des AudioContext, damit der Takt nicht vom Timer abhängt.
 */
export class MusicLoop {
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly config: MusicConfig,
  ) {}

  start(): void {
    if (this.timer !== null) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => {
      this.schedule();
    }, TICK_MS);
    this.schedule();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD_SECONDS) {
      this.playStep(this.nextTime);
      this.nextTime += this.config.stepSeconds;
      this.step += 1;
    }
  }

  private playStep(when: number): void {
    const index = this.step % this.config.lead.length;
    this.tone(this.config.lead[index] ?? 0, when, 'triangle', 0.5);
    this.tone(this.config.bass[index] ?? 0, when, 'sine', 0.9);
  }

  private tone(hz: number, when: number, wave: OscillatorType, level: number): void {
    if (hz <= 0) return;
    const { stepSeconds } = this.config;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = hz;
    const amp = this.ctx.createGain();
    const span = stepSeconds * 0.9;
    amp.gain.setValueAtTime(0.0001, when);
    const peak = level * this.config.gain;
    amp.gain.exponentialRampToValueAtTime(peak, when + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + span);
    osc.connect(amp).connect(this.out);
    osc.start(when);
    osc.stop(when + span + 0.05);
  }
}
