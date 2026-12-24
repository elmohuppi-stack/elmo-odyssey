import { z } from 'zod';
import raw from './audio.json';

/** Töne (WORLD_KIT und BAU §14): Geräusche aus Rauschen und Tonhöhenverlauf, ohne Audiodateien. */
const Positive = z.number().positive();
const Seconds = z.number().positive().max(5);

/** Schalter im Pausenmenü. Jeder Klang gehört zu genau einer Gruppe. */
export const SOUND_GROUPS = ['swing', 'dodge', 'impact', 'guard', 'fall'] as const;
export const SoundGroupSchema = z.enum(SOUND_GROUPS);
export type SoundGroup = z.infer<typeof SoundGroupSchema>;

const NoiseLayer = z.object({
  kind: z.literal('noise'),
  seconds: Seconds,
  filterHz: Positive,
  q: Positive,
  attack: z.number().nonnegative(),
  gain: Positive,
});

const ToneLayer = z.object({
  kind: z.literal('tone'),
  seconds: Seconds,
  fromHz: Positive,
  toHz: Positive,
  attack: z.number().nonnegative(),
  gain: Positive,
  wave: z.enum(['sine', 'triangle', 'square', 'sawtooth']),
});

const CueSchema = z.object({
  group: SoundGroupSchema,
  gain: Positive,
  layers: z.array(z.discriminatedUnion('kind', [NoiseLayer, ToneLayer])).min(1),
});
export type CueSpec = z.infer<typeof CueSchema>;

/** Dauerrauschen: tiefpassgefiltert, die Lautstärke schwillt langsam an und ab. */
const AmbientLayer = z.object({
  filterHz: Positive,
  gain: Positive,
  swellSeconds: Positive,
  swellDepth: z.number().min(0).max(1),
});
export type AmbientSpec = z.infer<typeof AmbientLayer>;

export const AudioSchema = z.object({
  masterGain: Positive,
  music: z
    .object({
      gain: Positive,
      stepSeconds: Seconds,
      /** Tonhöhe je Schritt in Hz, 0 = Pause. Die Schleife läuft über alle Schritte. */
      lead: z.array(z.number().nonnegative()).min(1),
      bass: z.array(z.number().nonnegative()).min(1),
    })
    .refine((music) => music.lead.length === music.bass.length, {
      error: 'lead und bass brauchen gleich viele Schritte',
    }),
  ambience: z.object({ wind: AmbientLayer, surf: AmbientLayer }),
  cues: z.object({
    swing: CueSchema,
    dodge: CueSchema,
    hit: CueSchema,
    hurt: CueSchema,
    clang: CueSchema,
    parry: CueSchema,
    woodHit: CueSchema,
    breakWood: CueSchema,
    fall: CueSchema,
  }),
});
export type AudioConfig = z.infer<typeof AudioSchema>;

/** Name eines Klangs, den die Kampflogik meldet. */
export type SoundCue = keyof AudioConfig['cues'];

export function loadAudio(): AudioConfig {
  return AudioSchema.parse(raw);
}
