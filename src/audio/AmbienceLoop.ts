import type { AmbientSpec, AudioConfig } from '../data/audioData';

export interface OutdoorLevels {
  /** 0 bis 1: Anteil der eingestellten Lautstärke. */
  readonly wind: number;
  readonly surf: number;
}

/** Zeitkonstante, mit der sich die Lautstärke an neue Werte angleicht (s). */
const GLIDE = 0.6;

/** Wind und Brandung als gefiltertes Dauerrauschen mit langsamem An- und Abschwellen. */
export class AmbienceLoop {
  private readonly layers: Record<keyof OutdoorLevels, GainNode>;
  private readonly sources: Array<AudioScheduledSourceNode> = [];
  private last: OutdoorLevels = { wind: -1, surf: -1 };

  constructor(
    private readonly ctx: AudioContext,
    out: AudioNode,
    private readonly config: AudioConfig['ambience'],
    noise: AudioBuffer,
  ) {
    this.layers = {
      wind: this.build(config.wind, noise, out, 0),
      surf: this.build(config.surf, noise, out, 0.4),
    };
  }

  set(levels: OutdoorLevels): void {
    for (const key of ['wind', 'surf'] as const) {
      if (Math.abs(levels[key] - this.last[key]) < 0.02) continue;
      const target = levels[key] * this.config[key].gain;
      this.layers[key].gain.setTargetAtTime(target, this.ctx.currentTime, GLIDE);
      this.last = { ...this.last, [key]: levels[key] };
    }
  }

  stop(): void {
    for (const source of this.sources.splice(0)) source.stop();
  }

  /** Rauschen → Tiefpass → Schwellen → Lautstärke. Liefert den Lautstärkeregler. */
  private build(spec: AmbientSpec, noise: AudioBuffer, out: AudioNode, offset: number): GainNode {
    const source = this.ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.filterHz;
    const swell = this.ctx.createGain();
    swell.gain.value = 1 - spec.swellDepth / 2;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 1 / spec.swellSeconds;
    const depth = this.ctx.createGain();
    depth.gain.value = spec.swellDepth / 2;
    lfo.connect(depth).connect(swell.gain);
    const level = this.ctx.createGain();
    level.gain.value = 0;
    source.connect(filter).connect(swell).connect(level).connect(out);
    source.start(0, offset);
    lfo.start();
    this.sources.push(source, lfo);
    return level;
  }
}
