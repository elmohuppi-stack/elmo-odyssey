# Spielfigur aus Blender („Held“)

Status: umgesetzt (24.12.2026), Sichtung durch den Auftraggeber offen. Auftrag: die nach Vorlage modellierte Figur ersetzt die Klötzchenfigur des Spielers.

## Umfang
- Nur der Spieler. Gegner bleiben unverändert.
- Gelenke, Bewegungen, Kollisionskapsel und Spielwerte bleiben unverändert.
- Waffe und Schild kommen weiter aus `EquipmentVisuals`. Ohne Helm (verdeckt Haare und Gesicht) und ohne Umhang (der flache Umhang verdeckte den ganzen Rücken).

- Waffe und Schild lassen sich verstauen (Schwert in der Scheide an der Hüfte, Schild am Rücken).
- Bart: kurz getrimmt und gelockt (griechisch), Stand 24.12.2026.

## Weg
1. `tools/blender/make_figure.py` baut das Modell, `export_figure.py` vereinfacht es, fasst je Gelenk und Oberfläche zusammen und schreibt `src/assets/hero.glb`.
2. Netze heißen `<gelenk>__<matt|metall>`, Punkte liegen relativ zum Gelenk, Farben je Punkt.
3. Glied-Längen werden beim Export auf die Spielmaße gestreckt. Schulter, Kopf und Hüftbreite stehen in `look.json` → `figures.models.hero`.

## Abnahme
Höchstens 30 000 Dreiecke, keine neuen Konsolenfehler, Leben/Laufen/Ausweichen/Angriff im Browser angesehen.
