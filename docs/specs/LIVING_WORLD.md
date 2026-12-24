# Spezifikation: Lebendige Insel (Wiese, Himmel, Tiere)

Status: umgesetzt (24.12.2026), Sichtung durch den Auftraggeber offen. Auftrag nach Sichtung: „Die Welt sieht platt und unbelebt aus“.

## 1. Ziel und Grenzen

Die Insel Kalos soll Tiefe, Bewegung und Abwechslung bekommen. Der Klötzchen-Stil bleibt: gestuftes Gelände, Bausteine, Figuren. Nur Darstellung und Ton; Simulation, Kollision und Spielwerte ändern sich nicht (Ausnahme: zwei Schornsteine in den Bauplänen).

Nicht im Umfang: Dorfbewohner, Ziegen, Hühner und weiteres Dorfinventar (eigener Auftrag, siehe IDEAS).

## 2. Schritte

| Schritt | Inhalt |
|---|---|
| 1 Wiese und Boden | Dichtes Gras in Bodenfarbe, Blumennester, Kiesel, Wind in Gras, Büschen und Baumkronen, Farbflecken statt Schachbrett, weichere Fugen |
| 2 Himmel und Licht | Ziehende Wolken, Sonne mit Schein, ferne Inseln am Horizont, tiefere wärmere Sonne und weniger Umgebungslicht auf Kalos |
| 3 Leben | Möwen an der Küste, Vogelschwarm, Schmetterlinge, Rauch aus Häusern und Hütten, Windrauschen (Menü „Ton“: „Wind“; die Brandung wurde am 24.12.2026 auf Wunsch entfernt) |

## 3. Daten

- `data/scenery.json` (Schema `data/sceneryData.ts`): Bodenflecken, Wiese, Schwanken, Licht der Insel, Tiere, Rauch.
- `data/look.json` → `sky`: Wolken, Sonne, ferne Ketten (gilt auch für Arena und Duell).
- `data/audio.json` → `ambience`.
- `kalos.json` verliert `tufts`; die Wiese ersetzt die Büschel.

## 4. Technik

- Wiese: eigene Kacheln (`meadow.chunk` m) als `InstancedMesh`, nur im Umkreis der Figur, blendet im Shader zwischen `fade[0]` und `fade[1]` aus. Verteilung rein und deterministisch (`rendering/MeadowLayout.ts`, getestet). Kein Gras in Bauwerken.
- Wind: Vertex-Shader (`rendering/Wind.ts`), keine CPU-Last. Die Uhr läuft mit der Simulationszeit, steht also in der Pause.
- Tiere und Rauch: `InstancedMesh`, ohne Kollision (`rendering/Wildlife.ts`).
- Verfahren für Gras, Wind, Wolken und Flügel sind aus dem eigenen Projekt „elmo-skyrim“ des Auftraggebers übertragen. Keine fremden Assets.

## 5. Abnahme

| Kriterium | Prüfung |
|---|---|
| Draw Calls < 300, Dreiecke < 1,5 Mio | Debug-Overlay an Strand, Dorf, Olivenhof |
| Keine neuen Konsolenfehler | Browser |
| 60 FPS | Mensch misst auf Zielhardware |
