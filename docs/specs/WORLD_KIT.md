# Spezifikation: Welt-Bausatz und Kalos-Strand

Status: Schritte **W1 bis W4** (24.12.2026); Stand siehe DEVELOPMENT_STATUS. §9 bis §11 beschreiben W2 bis W4. Phase 4 ist auf Wunsch des Auftraggebers vor Phase 3 gezogen; die Duell-Probe gilt als angenommen.

## 1. Ziel

Aus Daten entsteht eine begehbare Insel: gestuftes Gelände, Bauwerke aus Bausteinen, Pflanzen, Wasser. Der erste Ort ist der Kalos-Strand (384 × 384 m, 6 × 6 Chunks). Er ist der Boden für alles Weitere (Quests, Schleichen, Beute).

## 2. Schritte von Phase 4

| Schritt | Inhalt |
|---|---|
| **W1 Bausatz und Gelände** | Dieses Dokument, §3 bis §8 |
| W2 Erkundung | Klettern an markierten Kanten, Aussichtspunkt mit Kamerafahrt, Karte, Kompass, Ortsnamen, Schnellreise |
| W3 Wasser und Höhle | Schwimmen, Höhle als eigener Raum, Mini-Boss-Platz |
| W4 Zerstörbares | Kisten, Amphoren und Tore zerfallen in Steine |

Nicht in W1: Dorfbewohner, Patrouillen und Wegfindung (Phase 3), Häuser von innen, Tag und Nacht.

## 3. Abnahme W1

| Kriterium | Prüfung |
|---|---|
| Alle Orte sind vom Startpunkt zu Fuß erreichbar | Unit-Test (Wegsuche auf dem Gelände mit Hindernissen) und Lauf der echten Figur in der Physik entlang aller Wege |
| Kein Durchfallen, kein Entkommen aus der Karte | Test: Rand und tiefes Wasser sind gesperrt |
| Draw Calls < 300, Dreiecke < 1,5 Mio | Debug-Overlay an allen Orten |
| 60 FPS auf Zielhardware | Mensch misst |
| Ladezeit < 10 s | Browser |

## 4. Gelände

- Raster: Zelle 1,6 m, Höhenstufe („Platte“) 0,16 m = ein Drittel eines Bausteins. Die Figur steigt bis zu drei Platten (ein Baustein) ohne Sprung.
- Höhe = Küstenprofil (Abstand zur Küstenlinie) + Hügel + Rauschen; Hügel und Rand steigen in Absätzen (`terraces`); danach **Wege** (Höhe je Wegpunkt) und **Plätze** (ebene Flächen), dann Runden auf Platten. Zuletzt werden auf Hügeln (innerhalb ihres Radius) Zellen gesenkt, bis keine mehr als `maxRise` Platten über einem Nachbarn liegt: jeder Hang ist ohne Sprung begehbar. Küste und Randberge sind ausgenommen. Steile Hügel werden dadurch niedriger.
- Oberfläche je Zelle: Weg, Platz, Fels (über einer Kante), Sand (niedrig), Gras. Farben je Oberfläche in den Daten.
- Meeresspiegel ist y = 0. Über tiefem Wasser sperrt eine unsichtbare Barriere die Gegner; die Figur schwimmt (§10). Die Kamera ignoriert Sperren.
- Kollision: gleich hohe Zellen werden zu großen Quadern zusammengefasst. Kein Heightfield, weil die Darstellung Stufen hat.

## 5. Bausteine und Bauwerke

- Einheiten: 0,4 m breit, senkrecht in Platten zu 0,16 m; ein Stein ist 3 Platten = 0,48 m hoch.
- `bricks.json`: Bausteintypen mit Form und Maß. Kanten sind gebrochen, keine Noppen (kein fremdes Erkennungszeichen).
- `structures.json`: Baupläne aus Teilen (`wall`, `slab`, `gable`, `column`, `door`, `crenels`, `stairs`, `brick`). Der Bauplan nennt Maße, Öffnungen und Farben; `StructureBuilder` legt daraus Steine im Verband und Kollisionsquader je Mauerstück.
- Drehung eines Bauwerks ist frei (Grad um die Hochachse).

## 6. Insel-Daten (`kalos.json`)

`terrain`, `surfaces`, `places` (Orte mit Radius), `structures` (Bauplan, Position, Drehung), `props` (einzeln gesetzt), `scatter` (gestreut nach Oberfläche, Höhe, Gebiet und Seed), `posts` (Gegner), `streaming` (Radien), `fog`, `spawn`.

Prüfung beim Laden: unbekannte Baupläne, Bausteine, Props und Gegnertypen führen zu einer lesbaren Fehlermeldung.

## 7. Laufzeit

- **Chunks** von 64 m. Drei Radien: Kollision, Nah-Details (Kanten am Boden, Grasbüschel) und Ausstattung (Bauwerke, Pflanzen). Das ferne Gelände bleibt immer sichtbar, in einfacher Form.
- **Darstellung:** ein Mesh je Gelände-Chunk; ein `InstancedMesh` je Bausteintyp und Prop-Typ über alle geladenen Chunks.
- **Gegner-Posten:** erscheinen beim Näherkommen, verschwinden mit Abstand. Besiegte bleiben bis zum Neustart weg.
- **Stufen glätten:** Kamera und Figur gleiten über Höhenstufen, die Simulation bleibt unverändert.
- Der Schatten der Sonne folgt der Figur.
- Modus `?modus=kalos`, Knopf im Pausenmenü. Arena und Duell bleiben.

## 8. Architektur

| Datei | Aufgabe |
|---|---|
| `data/worldSchemas.ts`, `data/worldData.ts` | Schemas, Laden, Querverweise |
| `world/Terrain.ts` | Höhen und Oberflächen (rein) |
| `world/TerrainBoxes.ts` | Zellen zu Quadern zusammenfassen (rein) |
| `world/StructureBuilder.ts` | Bauplan → Steine und Quader (rein) |
| `world/IslandLayout.ts` | Alles einer Insel, je Chunk sortiert (rein) |
| `world/ChunkGrid.ts` | Welche Chunks geladen sein müssen (rein) |
| `world/EnemyPosts.ts` | Wann welche Gegner erscheinen (rein) |
| `world/IslandPhysics.ts` | Kollision je Chunk |
| `world/GameWorld.ts` | Schnittstelle der Welt für `Game`; `ArenaWorld`, `IslandWorld` |
| `world/levels.ts` | Arena, Duell und Insel als wählbare Orte |
| `combat/EnemySource.ts`, `WaveSource.ts` | Woher Gegner kommen |
| `rendering/TerrainMesh.ts`, `BrickShapes.ts`, `InstancePool.ts`, `Water.ts`, `IslandView.ts` | Darstellung |
| `camera/StepSmoother.ts` | Stufen glätten (rein) |

## 9. W2 Erkundung

Neue Tasten: **X** benutzen (Gamepad Y), **M** Karte (Gamepad Zurück). Werte in `data/exploration.json`.

| Funktion | Verhalten |
|---|---|
| Klettern | Helle Griffsteine markieren kletterbare Kanten (Teil `climb` im Bauplan). Davor stehen, zur Wand blicken, Sprungtaste: die Figur steigt hoch und ein Stück über die Kante. Kein freies Klettern. Gegner klettern nicht |
| Aussichtspunkt | Auf dem Aussichtsturm **X**: Kamerafahrt einmal rundum, abbrechbar. Danach sind alle Orte auf Karte und Kompass **bekannt** |
| Ortsnamen | Beim Betreten eines Orts erscheint sein Name; beim ersten Besuch mit „Ort entdeckt" |
| Kompass | Leiste oben: Himmelsrichtungen und bekannte Orte relativ zum Blick |
| Karte | Von oben aus dem Gelände gezeichnet, mit Bauwerken, Orten und eigener Position. Hält das Spiel an |
| Schnellreise | In der Karte zu **besuchten** Orten. Nicht, solange Gegner nah sind |

Entdecktes gilt bis zum Neuladen der Seite. Dauerhaft wird es mit dem Speichersystem (BAU §9).

## 10. W3 Wasser und Höhle

- **Schwimmen:** Ist das Wasser tiefer als `swim.depth`, treibt die Figur an der Oberfläche, langsamer, ohne Sprung und Kampf. Vor flachem Grund hebt sie sich und läuft heraus. Die Sperre über tiefem Wasser gilt nur noch für Gegner; am Kartenrand stehen Wände für alle.
- **Grotte:** eigener Raum unter der Insel (`data/grotto.json`), Zugang auf einer Felseninsel vor der Küste, zu der man schwimmt. **X** führt hinein und hinaus. Innen eigenes Licht; die Insel wird solange nicht gezeichnet. Ob man drinnen ist, ergibt sich allein aus der Höhe der Figur.
- **Mini-Boss-Platz:** eine große Kammer mit erhöhtem Steinrund. Den Gegner selbst bringt ein späterer Schritt.

## 11. W4 Zerstörbares

- **Kisten, Amphoren und Tore** haben Lebenspunkte (`data/breakables.json`). Treffer ziehen den Schaden des Angriffs ab, je Angriff einmal. Gegen Dinge zählt der Treffer großzügiger als gegen Gegner (ab Körpermitte, Zuschlag `strikeMargin`), weil die Figur beim Vorstoß an ihnen abrutscht.
- Zerbrochen verschwinden Bild und Kollision, Steine fliegen auseinander und vergehen.
- Zwei Tore schließen die Durchgänge des Wachpostens. Wer nicht brechen will, klettert über die Rückwand oder nimmt die Bresche.
- Ein Neustart setzt alles wieder instand, eine Schnellreise nicht.

