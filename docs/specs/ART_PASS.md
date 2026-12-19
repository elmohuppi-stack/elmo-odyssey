# Spezifikation: Optik-Runde (Licht, Boden, Props, Figuren)

Status: Entwurf, noch nicht umgesetzt. Einordnung: nach der Abnahme von Phase 2 (Meilenstein A), vor Phase 3. Ein Auftrag = ein System: Diese Runde ändert nur das Rendering, keine Simulation und keine Spielwerte.

## 1. Ziel und Abnahme

Die Arena soll auf den ersten Blick als Ort lesbar sein, nicht als leere Fläche. Der Kampf bleibt dabei gut lesbar. Anlass ist der Vergleich mit dem parallel gebauten Spiel „expedition-22“ (Gras mit Büscheln, Steinplatten, Fässer und Kisten, Gesichter, weicher Himmelsverlauf). Der Stil dort dient nur als Vorlage für Dichte und Wärme. Wir übernehmen keinen Code und keine Assets.

| Kriterium | Abnahme |
|---|---|
| Ort | Ein Screenshot der Arena zeigt Boden mit Struktur, Himmelsverlauf, mindestens 3 Prop-Typen |
| Lesbarkeit | Telegrafie (weiß/rot) ist auf jedem Untergrund sofort erkennbar; Spieler und Gegner heben sich klar vom Boden ab |
| Figuren | Spieler, Soldat und Schwerer Kämpfer sind an der Silhouette unterscheidbar; alle haben ein Gesicht |
| Technik | Draw Calls < 300, ein schattenwerfendes Licht, FPS im Overlay vorher und nachher notiert; keine neuen Konsolenfehler |
| Daten | Alle Farben, Mengen und Positionen stehen in JSON mit Zod-Schema, nichts im Code |

## 2. Voraussetzung: Entscheidung E1

E1 (Klötzchen-Look bestätigen) muss vor dem Start fallen. Empfehlung: **ja, mit Gesichtern und Details**. Expedition zeigt, dass der Blockstil mit Gesicht, Haar, Helm und Waffe lebendig wirkt. Das Problem der Arena ist die leere Umgebung, nicht der Stil.

Zweite Entscheidung: **Palette**. Empfehlung: Struktur wie in expedition, Farben aus dem Griechenland-Setting (Terrakotta, Marmor, Olive, Meerblau, warmes Sonnenlicht).

## 3. Umfang

Schritte in dieser Reihenfolge. Jeder Schritt ist einzeln abnehmbar und läuft im Spiel.

### O1 Licht und Himmel
- Himmelsverlauf (Horizont → Zenit) und Dunst (Fog) für weichen Horizont.
- Sonne warm, ein schattenwerfendes Licht; Hemisphere-Licht für Himmels- und Bodenfarbe.
- Umsetzung in `rendering/Lighting.ts` (BAU §3). Werte in `look.json`, Abschnitt `sky`, `fog`, `lights`.

### O2 Boden
- Boden aus Kacheln (Gras, Stein, Pfad), Farbe pro Instanz, mit leichter Variation.
- Grasbüschel als `InstancedMesh`. Büschel und Kacheln erzeugen **keine** Kollision.
- Umsetzung in `rendering/BrickInstancer.ts` (BAU §3). Verteilung per festem Seed, damit Screenshots vergleichbar sind.

### O3 Props
- Fässer, Kisten, Säulen, Blumen, evtl. Brunnen. Als Instanzen, platziert über Daten.
- Dekoration ohne Kollision nur **außerhalb** der Kampffläche (Radius ≥ 14 m um den Mittelpunkt). Props mit Kollision erzeugen Hindernisse für die Gegner und sind bis zum Navmesh (Phase 3) tabu.
- Bestehende Mauern und Säulen aus `arena.json` und `testWorld.json` bleiben, bekommen aber wärmere Farben und Kanten.

### O4 Figuren
- Gesicht als austauschbare Textur oder kleine Boxen (Augen, Mund), Ausdruck „neutral“ und „entschlossen“.
- Haar-, Helm- und Hutvarianten, Schild und Waffe als sichtbare Teile (`figure/EquipmentVisuals.ts`, BAU §3).
- Soldat und Schwerer Kämpfer unterscheiden sich in Größe, Helmform und Farbe. Die Telegrafie-Farben (weiß/rot) gehören ausschließlich dem Glühen, nie der Kleidung.
- Spielerfigur behält die rote Tunika, Gegner bleiben im Blauton.

### O5 HUD-Look (optional)
- Helle, warme Panels mit Kontur, angelehnt an den Stil von expedition. Nur CSS (`ui/styles/hud.css`), keine neue Logik.

### Nicht im Umfang
Texturen/KTX2, Post-Processing, Wasser, Partikel und Funken, Animation, Sound, Zerstörung, Props mit Kollision.

## 4. Daten

Neue Datei `src/data/look.json` mit Zod-Schema in `src/data/lookSchemas.ts`, geladen in `main.ts` wie die übrigen Daten:

- `sky`: Farben Horizont/Zenit
- `fog`: Farbe, Nähe, Ferne
- `lights`: Sonnenfarbe, Intensität, Richtung; Hemisphere-Farben
- `ground`: Kachelgröße, Farbpalette, Büscheldichte, Seed
- `props`: Liste aus `{ type, position, rotation, scale }` plus Typdefinitionen (Maße, Farben)
- `figures`: Varianten für Gesicht, Haar, Helm je Gegnertyp

`config.json` behält nur Renderer-Grundwerte. Die Hintergrundfarbe zieht in `look.json` um.

## 5. Regeln für Lesbarkeit im Kampf

- Bodendetail bleibt kontrastarm. Der Boden darf nie heller oder bunter wirken als die Figuren.
- Weiß/Rot gehört der Telegrafie. Keine großen weißen oder roten Flächen im Boden oder in den Props.
- Kein Prop verdeckt die Kampffläche aus der Standardkamera.
- Vergleich vorher/nachher per Screenshot bei Welle 1 und bei einer Mischwelle mit rotem Angriff.

## 6. Architektur und Budgets

- Reine Rendering-Arbeit: Das HUD und die Simulation lesen und senden wie bisher. Keine Änderung an `combat/`, `enemy/` oder `physics/`.
- Namen aus BAU §3 werden weiterverwendet (`Lighting.ts`, `BrickInstancer.ts`, `EquipmentVisuals.ts`). Falls zusätzliche Dateien nötig sind, **erst BAU §3 anpassen, dann Code**.
- Draw Calls: Kacheln, Büschel und Props je Typ ein `InstancedMesh`. Messung im Debug-Overlay vor O1 und nach O4.
- Keine neuen Abhängigkeiten.

## 7. Tests

Unit-Tests für das Schema von `look.json` (gültig, fehlende Palette, ungültiger Prop-Typ) und für die deterministische Verteilung (gleicher Seed → gleiche Positionen). Optik und Lesbarkeit prüfen wir im Browser mit Screenshots.

## 8. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Mehr Detail verschlechtert die Lesbarkeit der Telegrafie | Regeln in §5, Screenshot-Vergleich bei Welle 1 und Mischwelle |
| Draw Calls steigen | Instancing, Messung vor und nach |
| Optik frisst Zeit aus Phase 3 | Zeitbox: ca. 1 Woche, Schritte O1–O4 einzeln abnehmbar, O5 optional |
| Stil driftet gegen GAME_DESIGN (§2.1) | Gesichter und Ausrüstung folgen GAME_DESIGN; Abweichungen zuerst dort dokumentieren |
