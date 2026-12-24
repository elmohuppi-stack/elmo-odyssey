import { SOUND_KEYS, type SoundKey, type SoundSettings } from '../audio/AudioSettings';

/** Anzeigenamen der Schalter. Reine Anzeige. */
const LABELS: Record<SoundKey, string> = {
  swing: 'Schwung der Waffe',
  dodge: 'Ausweichen',
  impact: 'Treffer auf Körper und Holz',
  guard: 'Schild und Parade',
  fall: 'Fallen und Zerbrechen',
  ambient: 'Wind und Meer',
  music: 'Musik',
};

/** Ein Schalter je Klanggruppe und Musik. Jede Änderung geht über `onChange` an das Spiel. */
export function buildSoundOptions(
  settings: SoundSettings,
  onChange: (key: SoundKey, on: boolean) => void,
): HTMLElement {
  const section = document.createElement('section');
  section.className = 'menu-group sound-options';

  const heading = document.createElement('h3');
  heading.textContent = 'Ton';

  const list = document.createElement('div');
  list.className = 'sound-list';
  for (const key of SOUND_KEYS) {
    const label = document.createElement('label');
    label.className = 'sound-option';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = settings[key];
    box.addEventListener('change', () => {
      onChange(key, box.checked);
    });
    const text = document.createElement('span');
    text.textContent = LABELS[key];
    label.append(box, text);
    list.appendChild(label);
  }

  const note = document.createElement('p');
  note.className = 'menu-note';
  note.textContent = 'Die Einstellung wird im Browser gespeichert.';

  section.append(heading, list, note);
  return section;
}
