import type { CueSpec } from '../data/audioData';

/** Hüllkurve: kurz ansteigen, dann exponentiell verklingen. */
function envelope(
  param: AudioParam,
  peak: number,
  attack: number,
  seconds: number,
  when: number,
): void {
  param.setValueAtTime(0.0001, when);
  param.exponentialRampToValueAtTime(peak, when + Math.max(attack, 0.005));
  param.exponentialRampToValueAtTime(0.0001, when + seconds);
}

/** Spielt einen Klang aus seiner Beschreibung auf `out` ab, ab Zeitpunkt `when`. */
export function playCue(
  ctx: AudioContext,
  out: AudioNode,
  spec: CueSpec,
  noise: AudioBuffer,
  when: number,
): void {
  const bus = ctx.createGain();
  bus.gain.value = spec.gain;
  bus.connect(out);
  for (const layer of spec.layers) {
    if (layer.kind === 'noise') {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = layer.filterHz;
      filter.Q.value = layer.q;
      const amp = ctx.createGain();
      envelope(amp.gain, layer.gain, layer.attack, layer.seconds, when);
      source.connect(filter).connect(amp).connect(bus);
      source.start(when, Math.random() * 0.5, layer.seconds + 0.05);
    } else {
      const osc = ctx.createOscillator();
      osc.type = layer.wave;
      osc.frequency.setValueAtTime(layer.fromHz, when);
      osc.frequency.exponentialRampToValueAtTime(layer.toHz, when + layer.seconds);
      const amp = ctx.createGain();
      envelope(amp.gain, layer.gain, layer.attack, layer.seconds, when);
      osc.connect(amp).connect(bus);
      osc.start(when);
      osc.stop(when + layer.seconds + 0.05);
    }
  }
}

/** Weißes Rauschen, einmal erzeugt und für alle Klänge wiederverwendet. */
export function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
