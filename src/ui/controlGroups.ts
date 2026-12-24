/**
 * Alle Tasten nach Themen, einmal definiert: Tasten-Hilfe (H) und Menü zeigen dieselbe Liste.
 * Reine Anzeige, keine Spielwerte.
 */
export interface ControlRow {
  readonly keys: string;
  readonly effect: string;
  /** Entsprechung am Gamepad, nur im Menü gezeigt. */
  readonly pad?: string;
}

export interface ControlGroup {
  readonly title: string;
  readonly rows: readonly ControlRow[];
}

export const CONTROL_GROUPS: readonly ControlGroup[] = [
  {
    title: 'Bewegen',
    rows: [
      { keys: 'W A S D / Pfeile', effect: 'bewegen', pad: 'linker Stick' },
      { keys: 'Maus', effect: 'Kamera drehen (nach Klick)', pad: 'rechter Stick' },
      { keys: 'Leertaste', effect: 'springen', pad: 'A' },
      { keys: 'Shift', effect: 'sprinten', pad: 'L3' },
      { keys: 'C', effect: 'schleichen ein/aus', pad: 'B' },
      { keys: 'Leertaste an Griffen', effect: 'klettern' },
      { keys: 'E', effect: 'benutzen', pad: 'Y' },
      { keys: 'M', effect: 'Karte und Schnellreise (Insel)', pad: 'Zurück' },
    ],
  },
  {
    title: 'Kampf',
    rows: [
      { keys: 'R', effect: 'Waffen ziehen/wegstecken', pad: 'Steuerkreuz oben' },
      { keys: 'LMB / F', effect: 'leichter Angriff, 3× = Kombo', pad: 'RT' },
      { keys: 'LMB / F halten, G', effect: 'schwerer Angriff', pad: 'RB' },
      { keys: 'Leertaste bei Gegnern', effect: 'ausweichen', pad: 'X' },
      { keys: 'Q / RMB tippen, halten', effect: 'parieren / blocken', pad: 'LB' },
    ],
  },
  {
    title: 'Spezialschläge',
    rows: [
      { keys: 'F auf Abstand', effect: 'Sprunghieb' },
      { keys: 'G auf Abstand', effect: 'Ausfallstoß' },
      { keys: 'Leertaste, dann F', effect: 'Hieb aus der Bewegung' },
      { keys: 'Q halten + F', effect: 'Schildstoß' },
      { keys: 'G gegen Block', effect: 'Tritt, bricht den Block' },
      { keys: 'G bei 2+ Gegnern', effect: 'Drehhieb' },
      { keys: 'F bei „?“', effect: 'Konter' },
      { keys: 'F am Boden', effect: 'Finisher' },
    ],
  },
  {
    title: 'System',
    rows: [
      { keys: 'Esc', effect: 'Menü', pad: 'Start' },
      { keys: 'H', effect: 'Tasten-Hilfe' },
      { keys: 'P / O / F1', effect: 'Pause / Einzelschritt / Debug' },
    ],
  },
];
