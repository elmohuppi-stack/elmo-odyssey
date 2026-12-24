import type { AudioConfig, SoundCue } from '../data/audioData';
import { makeNoise, playCue } from './Voices';
import { MusicLoop } from './MusicLoop';
import { saveSoundSettings, withSetting, type SoundKey, type SoundSettings } from './AudioSettings';

/** Web Audio: Klänge und Musik. Ohne Web Audio bleibt alles stumm, ohne Fehler. */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private music: MusicLoop | null = null;
  private settings: SoundSettings;
  private readonly unlockListener = (): void => {
    this.unlock();
  };

  constructor(
    private readonly config: AudioConfig,
    settings: SoundSettings,
    private readonly storage: Storage | null,
  ) {
    this.settings = settings;
  }

  get current(): SoundSettings {
    return this.settings;
  }

  /** Beim ersten Klick oder Tastendruck den Ton freigeben; der Browser verlangt das. */
  start(): void {
    this.unlock();
    window.addEventListener('pointerdown', this.unlockListener);
    window.addEventListener('keydown', this.unlockListener);
  }

  /** Schaltet eine Gruppe oder die Musik und merkt sich das. */
  setEnabled(key: SoundKey, on: boolean): void {
    this.settings = withSetting(this.settings, key, on);
    saveSoundSettings(this.settings, this.storage);
    if (this.musicBus) this.musicBus.gain.value = this.settings.music ? 1 : 0;
  }

  /** Spielt einen Klang, wenn seine Gruppe an ist und der Ton freigegeben wurde. */
  play(cue: SoundCue): void {
    const spec = this.config.cues[cue];
    if (!this.ctx || !this.master || !this.noise || !this.settings[spec.group]) return;
    if (this.ctx.state !== 'running') return;
    playCue(this.ctx, this.master, spec, this.noise, this.ctx.currentTime + 0.005);
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.unlockListener);
    window.removeEventListener('keydown', this.unlockListener);
    this.music?.stop();
    this.music = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  private unlock(): void {
    if (this.ctx === null) {
      const Context = globalThis.AudioContext;
      if (typeof Context !== 'function') return;
      this.ctx = new Context();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.config.masterGain;
      this.master.connect(this.ctx.destination);
      this.noise = makeNoise(this.ctx);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.settings.music ? 1 : 0;
      this.musicBus.connect(this.master);
      this.music = new MusicLoop(this.ctx, this.musicBus, this.config.music);
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    this.music?.start();
  }
}
