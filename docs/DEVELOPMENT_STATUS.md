# Entwicklungsstand

Letzte Aktualisierung: 19.12.2026

## Aktuelle Phase
**Phase 1 – Bewegung & Kamera** (umgesetzt, Browser-Prüfung teilweise; Gamepad, Ziel-FPS und Spielgefühl offen – siehe unten)

Phase 0 ist auf `origin/main` (Commit `71483aa`).

## Erledigt

### Phase 0 – Fundament
- [x] Vite + TypeScript (strict) + Three.js + Rapier, Git-Repository (Branch `main`)
- [x] Fester 60-Hz-Takt mit Akkumulator, Frame-Zeit-Kappung, Render-Interpolation (`core/`)
- [x] Pause, Zeitlupe, Einzelschritt (`core/TimeControl.ts`), typisierter EventBus (`core/EventBus.ts`)
- [x] InputManager (Tastatur, Maus mit Pointer-Lock, Gamepad) + ActionMap (`input/`)
- [x] Zod-Schemas und Lader für `src/data/*.json` mit lesbaren Fehlermeldungen
- [x] Debug-Overlay (F1): FPS, Draw Calls, Dreiecke, Simulationssteuerung, Physik-Wireframes, Spielerwerte
- [x] Vitest, ESLint (typisiert, strict), Prettier

### Phase 1 – Bewegung & Kamera (Spezifikation: [specs/PLAYER_CONTROLLER.md](specs/PLAYER_CONTROLLER.md))
- [x] Testwelt als Daten (`src/data/testWorld.json`): Ebene, Rampe 11°, Hügel 35°, Treppe 6 × 0,25 m, Ledge 0,5 m, Mauer 2 m, Gang 1,2 m, Säulen
- [x] Reine Logik mit Tests: `JumpBuffer` (Coyote-Time, Sprungpuffer), `Locomotion` (Geschwindigkeit, Sprunghöhe), `LocomotionState` (Zustände idle … land)
- [x] Kinematischer Rapier-Character-Controller (`physics/CharacterBody.ts`): Autostep, Snap-to-ground, Steigungsgrenzen
- [x] `player/Player.ts` verbindet Logik und Physik; Bewegung relativ zur Kamera (`player/MoveIntent.ts`)
- [x] Klötzchenfigur als Gelenk-Hierarchie (`figure/FigureRig.ts`), Pose-System über JSON-Keyframes (`animation/ClipSampler.ts`, `data/animations.json`), Überblendung (`animation/Animator.ts`), 8 Clips
- [x] Third-Person-Orbitkamera (`camera/OrbitCamera.ts`), Modi als Daten (`camera/CameraModes.ts`, nur `explore` aktiv), Wandkollision per Kugel-Cast (`physics/CameraCollision.ts`)
- [x] Steuerung: Tastatur (WASD/Pfeile, Leertaste, Shift, C/Strg), Maus (Klick sperrt den Mauszeiger), Gamepad (linker/rechter Stick, A, L3, B)
- [x] Tests: 78 Unit-Tests grün (`npm test`), `npm run lint` grün, `npm run build` läuft durch

## Abnahme Phase 1 (aus [PLAN.md](PLAN.md))

| Kriterium | Stand |
|---|---|
| Figur steuert sich präzise mit Tastatur | Im Browser geprüft: Gehen, Laufen, Stoppen und Richtungswechsel. Steuerung nach Kameradrehung nicht geprüft |
| Figur steuert sich präzise mit Gamepad | **Nicht geprüft** (kein Gerät). Zuordnung in `controls.json` vorhanden |
| Rampe ohne Sprung begehbar | Geprüft: Rampe 11° (Höhe ca. 0,15 m bei z = −6,6, 0,26 m bei z = −7,15) |
| Hügel 35° begehbar | **Nicht im Browser geprüft** |
| Treppe ohne Sprung | Geprüft: 6 Stufen à 0,25 m, Höhen 0,28 → 1,04 → 1,52 m, fällt am oberen Ende auf den Boden |
| Stufe 0,5 m nur per Sprung | Geprüft: Sprung nach vorn landet auf der Stufe (Y ≈ 0,52). Blockade ohne Sprung nicht separat geprüft |
| Kamera schneidet keine Wände | Stichprobe an Hügel und Säulen, im Screenshot plausibel. Mauer und enge Gänge **nicht** systematisch geprüft |
| Sprungtiming (Coyote, Puffer) | Unit-Tests grün. Im Spiel nicht separat gemessen |
| 60 FPS | Im Testbrowser (headless) 17–44 FPS. Messung auf Zielhardware steht aus |

**Stopp-Kriterium** (aus PLAN.md): Fühlt sich die Bewegung nach 3 Wochen schwammig an → Controller-Parameter-Session vor dem Kampf. Das muss ein Playtest zeigen, nicht der Code.

## Steuerung (Stand Phase 1)

| Aktion | Tastatur/Maus | Gamepad |
|---|---|---|
| Bewegen | W A S D / Pfeiltasten | Linker Stick |
| Kamera drehen | Maus (nach Klick auf das Spiel) | Rechter Stick |
| Springen | Leertaste | A |
| Sprinten | Shift | L3 (Stick drücken) |
| Ducken | C oder Strg | B |
| Debug-Overlay | F1 | – |
| Pause / Einzelschritt / Spieler zurücksetzen | P / O / R | – |

Hinweis: Der Mauszeiger wird beim Klick aufs Spiel gesperrt. Esc gibt ihn wieder frei.

## Offene Entscheidungen
- [ ] E1 Klötzchen-Look bestätigen (Empfehlung: ja) – der aktuelle Look ist umgesetzt
- [ ] E2 Endgültiger Titel (bis Release)
- [ ] E3 Gamepad ab MVP (Empfehlung: ja) – angebunden, noch nicht am Gerät geprüft
- [ ] E4 Sprachen DE + EN von Anfang an

## Nächste Aufgaben
- [ ] Phase 1 abnehmen: Gamepad am Gerät testen, Hügel und enge Gänge prüfen, Spielgefühl (Playtest, 15 min)
- [ ] Commit und Push des Phase-1-Stands (auf Wunsch)
- [ ] Phase 2 – Kampf-Arena: Spezifikation `docs/specs/COMBAT_SYSTEM.md` zuerst

## Bekannte Probleme und Vereinfachungen
- **Ducken** ändert die Körperhöhe nicht (Collider bleibt gleich). Relevant erst beim Schleichen (Phase 3).
- **Rampen** sind Quader, deren Unterseite unter dem Boden bzw. frei in der Luft endet. Für die Testwelt genügt das; echte Geländeformen folgen in Phase 4.
- **Figur** ist 0,8 m hoch über den Füßen, die Capsule 0,9 m. Optisch unbedenklich, aber nicht exakt deckungsgleich.
- **Sprung-Erkennung** „am Boden" nutzt den Character-Controller, kein eigener Raycast.
- **Kamera-Wandkollision** wirkt sofort bei Hindernissen und glättet nur das Zurückziehen. Bei sehr engen Räumen steht die Kamera auf dem Mindestabstand (0,8 m).
- **Produktions-Bundle** ca. 5 MB unkomprimiert (ca. 1,8 MB gzip), weil `@dimforge/rapier3d-compat` das WASM als Base64 einbettet. Vor Phase 4 prüfen, ob `@dimforge/rapier3d` mit separater WASM-Datei besser passt.
- **Abweichungen von BAU §3** (Dateinamen): `player/LocomotionState.ts` statt `PlayerStateMachine.ts`, `camera/OrbitCamera.ts` und `camera/CameraModes.ts` statt `rendering/CameraRig.ts`, `animation/ClipSampler.ts` neu. BAU §3 ist entsprechend angepasst.

## Neue Abhängigkeiten (mit Begründung)

Laufzeit:
- `three` – 3D-Rendering (BAU §1).
- `@dimforge/rapier3d-compat` – Physik und Character-Controller (BAU §1). Compat-Variante, damit das WASM ohne eigene Vite-Konfiguration funktioniert. Siehe Bekannte Probleme.
- `zod` – Validierung aller Daten in `src/data` (BAU §1, CLAUDE.md).
- `lil-gui` – Parameter-Panel im Debug-Overlay (BAU §1).
- `stats.js` – FPS-Anzeige im Debug-Overlay (BAU §1).

Entwicklung:
- `vite`, `typescript` – Build und Typprüfung (BAU §1).
- `vitest` – Unit-Tests (BAU §1).
- `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `eslint-config-prettier` – Linting (BAU §11, `npm run lint`).
- `prettier` – einheitliche Formatierung.
- `@types/three`, `@types/stats.js` – Typdefinitionen; `stats.js` bringt keine eigenen mit.

Phase 1 hat keine neuen Abhängigkeiten eingeführt.

Noch nicht eingeführt (bewusst): `recast-navigation-js` (Phase 3), `howler` (Audio), `idb` (Speichern), `@playwright/test` (E2E-Smoke-Test).
