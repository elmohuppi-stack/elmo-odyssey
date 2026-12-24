# Projektplan und Roadmap

Stand 19.12.2026 · Annahme: **1 Entwickler mit KI-Unterstützung (Claude Code / Codex), ca. 20–25 h pro Woche.** Bei Vollzeit Dauer etwa halbieren.

> **Änderung 24.12.2026 (Entscheidung des Auftraggebers):** Die Duell-Probe ist angenommen. **Phase 4 kommt vor Phase 3.** Der Wachposten am Kalos-Strand steht zunächst ohne Patrouillen und Schleichen; beides folgt mit Phase 3 auf der fertigen Karte. Der Playtest von Phase 2 mit 5 Personen bleibt offen und wird mit dem Kalos-Strand zusammengelegt.

Jede Phase endet mit einem **spielbaren Build** und einer **Weiter-/Stopp-Entscheidung**. Eine Phase gilt erst als fertig, wenn alle Abnahmekriterien erfüllt sind.

---

## Übersicht

| Phase | Name | Dauer (Teilzeit) | Ergebnis | Meilenstein |
|---|---|---|---|---|
| 0 | Fundament | 1–2 Wochen | Projekt, Tooling, Debug-Overlay | |
| 1 | Bewegung & Kamera | 2–3 Wochen | Figur läuft durch Testwelt | |
| 2 | Kampf-Arena | 4–6 Wochen | Kampf gegen 3 Gegnertypen | **A: Kampf-Arena** |
| 4 (vorgezogen) | Welt-Bausatz & Erkundung | 4–6 Wochen | Kalos-Strand begehbar | |
| 3 (danach) | KI & Stealth | 3–5 Wochen | Infiltrierbarer Wachposten | |
| 5 | RPG & Quests | 3–5 Wochen | Beute, Level, 4–5 Quests, Speichern | **B: Vertical Slice** |
| 6 | Weltausbau | 8–12 Wochen | Asteria, Schiff, Fraktionen | |
| 7 | Inhalte | 8–12 Wochen | Thalassa, Kerberos-Fels, Story, Bosse | |
| 8 | Politur & Release | 4–6 Wochen | Veröffentlichung | **V1.0** |

**Meilenstein A** nach ca. 2–3 Monaten · **Meilenstein B** nach ca. 5–7 Monaten · **V1.0** nach ca. 12–16 Monaten.

---

## Phase 0 – Fundament (1–2 Wochen)

- Vite + TypeScript (strict) + Three.js + Rapier (WASM) aufsetzen.
- Ordnerstruktur nach [BAU.md](BAU.md) §3.
- Fester Simulations-Takt (60 Hz) mit Render-Interpolation.
- EventBus, InputManager (Tastatur, Maus mit Pointer-Lock, Gamepad), Aktions-Mapping.
- Debug-Overlay (lil-gui + stats.js): FPS, Draw Calls, Physik-Wireframes, Zeitlupe, Pause/Einzelschritt.
- Vitest, ESLint, Prettier, Git-Repository, `CLAUDE.md` mit Entwicklungsregeln.
- Zod-Schemas + Lader für `src/data/*.json`.

**Abnahme:** `npm run dev` zeigt einen Würfel auf einer Ebene mit Physik; `npm test` läuft grün; Debug-Overlay umschaltbar mit F1.

---

## Phase 1 – Bewegung & Kamera (2–3 Wochen)

- Klötzchenfigur aus Grundformen (Platzhalter), Gelenk-Hierarchie.
- Pose-/Animationssystem v1: Keyframes je Gelenk als JSON, Überblendung zwischen Posen.
- Animationen: Idle, Walk, Run, Sprint, Jump, Fall, Land, Crouch.
- Kinematischer Character Controller (Rapier): Treppen, Rampen, Bodenprüfung, Coyote-Time, Jump-Buffer.
- Third-Person-Kamera mit Kollisionsvermeidung und Kameramodi-Grundgerüst.
- Testwelt: Rampen, Treppen, Mauern, enge Gänge, Säulen.

**Abnahme:** Figur steuert sich präzise mit Tastatur und Gamepad; Kamera schneidet keine Wände; 60 FPS.

**Stopp-Kriterium:** Fühlt sich die Bewegung nach 3 Wochen schwammig an → Controller-Parameter-Session, bevor Kampf beginnt.

---

## Phase 2 – Kampf-Arena (4–6 Wochen) → Meilenstein A

- Spieler-Zustandsmaschine mit Cancel-Fenstern.
- Angriffsdefinitionen (Windup/Active/Recovery) datengetrieben.
- Hitbox-System mit Trefferliste je Angriff.
- Leichte Kombo, schwerer + aufgeladener Angriff, Ausweichen mit I-Frames, Parieren, Blocken, Konter.
- Leben, Haltung, Adrenalin; Fähigkeiten Stierstoß + Wirbel der Winde.
- Gegner: Soldat, Bogenschütze, Schwerer Kämpfer mit einfacher Kampf-KI.
- Combat Director v1 (Angriffs-Tokens).
- Telegrafie (weiß/rot), Hit-Stop, Kamera-Ruck, Funken, erste Sounds.
- Soft-Lock-on + Zielwechsel.
- HUD v1: Leben, Adrenalin, Gegnerleisten.
- Arena 40 × 40 m mit Wellen (2, 3, 4 Gegner + Mischwelle).

**Abnahme (Meilenstein A):**

| Test | Kriterium |
|---|---|
| Parieren | 5 Testspieler beschreiben das Timing als „fair" |
| Ausweichen | Rote Angriffe sind zuverlässig vermeidbar |
| Gruppe | Kampf gegen 4 Gegner ist schwer, aber gewinnbar ohne Glück |
| Gefühl | Mind. 3 von 5 Testern wollen eine zweite Runde |
| Technik | 60 FPS mit 8 Gegnern, keine Treffer „durch Wände" |

**Weiter/Stopp:** Wenn der Kampf nicht überzeugt → 2–3 Wochen Iteration, **keine** Weltarbeit. Das ist die wichtigste Entscheidung des Projekts.

---

## Phase 3 – KI & Stealth (3–5 Wochen)

- Navmesh (recast-navigation-js), Patrouillenrouten, Rückkehr zum Posten.
- Wahrnehmung: Sichtkegel + Raycast, Geräuschereignisse, Erkennungsleiste.
- Zustände Suspicious/Search/Alert, Alarm, Signalhorn, Verstärkung.
- Ducken, Schleichen, Verstecke (Gras/Heu), Stein werfen.
- Attentate (hinten, oben, aus Versteck), Helm-Spuren.
- Testlevel: Wachposten mit 6–8 Gegnern, 3 Zugangswegen.

**Abnahme:** Posten ist komplett unentdeckt lösbar; Gegner finden den Spieler nach Alarm glaubwürdig; Debug zeigt Sichtkegel und Pfade.

---

## Phase 4 – Welt-Bausatz & Erkundung (4–6 Wochen)

- Baustein-Set v1 (ca. 40 Teile) + Instancing-Renderer.
- Level-Workflow: Insel als Daten (`kalos.json`, Baupläne in `structures.json`), geprüft beim Laden und in Tests. Spezifikation: [specs/WORLD_KIT.md](specs/WORLD_KIT.md). Blender nur, falls Daten nicht mehr reichen.
- Terrain (gestuftes Höhenfeld), Wasser (Shader), Vegetation instanziert.
- Chunk-System v1 (Laden/Entladen, KI-Aktivierung nach Distanz).
- Klettern über markierte Kanten, Schwimmen.
- Aussichtspunkt, Karte (aufdeckbar), Kompass, Schnellreise.
- Zerstörbare Objekte (Kisten, Tore).
- Kalos-Strand: Fischerdorf, Wachposten, Aussichtspunkt, Höhle.

**Abnahme:** Kalos-Strand komplett begehbar, Ladezeit < 10 s, stabile 60 FPS, alle 60–90 s etwas zu entdecken.

---

## Phase 5 – RPG & Quests (3–5 Wochen) → Meilenstein B

- Inventar, Ausrüstung (sichtbar an der Figur), Seltenheit, Schnellvergleich.
- Beutetabellen, Truhen, Händler.
- Level 1–8, Fähigkeitsbaum v1 (je Baum 3–4 Knoten), 4 Fähigkeiten.
- Bogen.
- Quest-System (datengetrieben, Schritte + Bedingungen + Flags), Dialogboxen.
- 4–5 Quests inkl. Tutorial und Mini-Boss (Höhlenzyklop o. ä.).
- Speichern/Laden (IndexedDB, versioniert), Autosave an Lagerfeuern.
- Hauptmenü, Einstellungen, Tastenbelegung.

**Abnahme (Meilenstein B):** 45–60 min Spielzeit ohne Hilfe von außen; Spielstand übersteht Neuladen; externer Playtest mit 5 Personen + Feedback-Auswertung.

**Danach:** Entscheidung über Veröffentlichung des Vertical Slice (z. B. itch.io) zur Feedbacksammlung.

---

## Phase 6 – Weltausbau (8–12 Wochen)

- Asteria: Hafenstadt, 2 Dörfer, Festung, Lager, Banditenschlucht, Tempel.
- Schiff (frei steuerbar in Meereszone), Häfen, Anlegen.
- Fraktionskontrolle + erste Eroberungsschlacht.
- Kopfgeldjäger-System v1 (5 Champions).
- Gegner Assassine, Kommandant, Wildtiere.
- Tag/Nacht-Zyklus (vereinfacht).
- LOD, Performance-Budget-Prüfung.

## Phase 7 – Inhalte (8–12 Wochen)

- Thalassa (Tauchen, Wrack, Piraten), Kerberos-Fels (Endspiel).
- Hauptgeschichte Akte 2–3, 25–35 Nebenquests.
- 4 Bosse mit Phasen, legendäre Sets, Schmied.
- Restliche Fähigkeiten (12), Level bis 20.
- Entscheidungen und Folgen.

## Phase 8 – Politur & Release (4–6 Wochen)

- Balancing-Durchläufe, Schwierigkeitsgrade.
- Musik, Sound-Mix, Animations-Politur.
- Performance auf Zielhardware, Asset-Komprimierung, Ladebildschirm.
- Barrierefreiheit, Lokalisierung DE/EN.
- Fehlerjagd, Speicherstand-Migration testen.
- Lizenzprüfung aller Assets (`ASSETS_LICENSES.md`), Titelprüfung.
- Veröffentlichung (statisches Hosting).

---

## Risikoregister

| Risiko | Wahrscheinl. | Wirkung | Gegenmaßnahme | Prüfen in |
|---|---|---|---|---|
| Kampf fühlt sich nicht gut an | mittel | sehr hoch | Arena zuerst, Telegrafie, Hit-Stop, Testspieler | Phase 2 |
| Animationen wirken steif/billig | mittel | hoch | Klötzchen-Stil macht Steifheit zum Stilmittel; Squash & Stretch, Partikel | Phase 1–2 |
| Feature-Ausweitung | hoch | sehr hoch | Umfangstabelle GAME_DESIGN §14, neue Ideen nur in `docs/IDEAS.md` | laufend |
| KI-generierter Code wird unübersichtlich | hoch | hoch | CLAUDE.md-Regeln, Spezifikation je System, Tests, kleine PRs | laufend |
| Performance mit großer Welt | mittel | hoch | Instancing, Chunks, Budgets, frühe Messung | Phase 4, 6 |
| Downloadgröße/Ladezeit | mittel | mittel | Meshopt, KTX2, Lazy Loading je Insel | Phase 4 |
| Rechtliche Probleme (Marken, Assets) | mittel | sehr hoch | Eigene Namen/Figuren, Lizenzliste, keine Fremdbilder | Phase 0, 8 |
| Navmesh/Pathfinding-Fehler | mittel | mittel | Debug-Visualisierung, Fallback auf direkte Verfolgung | Phase 3 |
| Motivation/Ausdauer (Langzeitprojekt) | mittel | hoch | Spielbare Builds alle 2 Wochen, öffentlicher Slice | laufend |

---

## Arbeitsrhythmus

- **2-Wochen-Zyklen:** Ziel festlegen → Spezifikation (`docs/specs/`) → Umsetzung → spielbarer Build → `DEVELOPMENT_STATUS.md` aktualisieren.
- **Wöchentlicher Playtest** (selbst, 15 min) mit Notizen.
- **Ideen-Parkplatz:** Alles, was nicht im aktuellen Meilenstein steht, landet in `docs/IDEAS.md`.
