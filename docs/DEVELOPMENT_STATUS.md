# Entwicklungsstand

Letzte Aktualisierung: 19.12.2026

## Aktuelle Phase
**Phase 0 – Fundament** (umgesetzt, Abnahme geprüft – siehe unten; noch nicht committet)

## Erledigt
- [x] Konzept geprüft ([REVIEW.md](REVIEW.md))
- [x] Vision, Game Design, Plan, Bau-Dokument, README
- [x] Git-Repository (vorhanden, Branch `main`)
- [x] Vite + TypeScript (strict) + Three.js + Rapier aufgesetzt
- [x] Ordnerstruktur nach [BAU.md](BAU.md) §3 (Teilmenge: `core`, `input`, `physics`, `rendering`, `world`, `debug`, `data`, `ui`)
- [x] Fester 60-Hz-Takt mit Akkumulator, Frame-Zeit-Kappung, Render-Interpolation (`core/FixedStepper.ts`, `core/GameLoop.ts`, `core/Game.ts`)
- [x] Pause, Zeitlupe, Einzelschritt (`core/TimeControl.ts`)
- [x] EventBus (typisiert) für UI → Spiel-Befehle und Spiel → UI-Zustand (`core/EventBus.ts`, `core/events.ts`)
- [x] InputManager (Tastatur, Maus mit Pointer-Lock, Gamepad) + ActionMap, Aktionen in `src/data/controls.json` (`input/`)
- [x] Zod-Schemas und Lader für `src/data/*.json` mit lesbaren Fehlermeldungen (`data/schemas.ts`, `data/loadData.ts`)
- [x] Debug-Overlay (F1) mit lil-gui und stats.js: FPS, Draw Calls, Dreiecke, Pause/Einzelschritt/Zeitlupe, Würfel-Reset, Physik-Wireframes (`debug/`)
- [x] Szene: Würfel auf Ebene mit Physik, Schatten (`world/Sandbox.ts`, `rendering/`)
- [x] Vitest (29 Tests in `tests/unit/`), ESLint (typed, strict), Prettier
- [x] Lint (`npm run lint`) grün, Tests (`npm test`) grün, Produktionsbuild (`npm run build`) läuft durch
- [x] Im Browser geprüft: Würfel fällt auf Ebene, Pfeiltasten bewegen, Leertaste springt, F1 schaltet Overlay, P pausiert, R setzt zurück, Wireframes schaltbar, keine Konsolenfehler

## Abnahme Phase 0 (aus [PLAN.md](PLAN.md))
- [x] `npm run dev` zeigt einen Würfel auf einer Ebene mit Physik
- [x] `npm test` läuft grün
- [x] Debug-Overlay umschaltbar mit F1

Hinweis: Die Bildrate wurde nur im Testbrowser gemessen (headless, ca. 14–40 FPS). Die 60-FPS-Messung auf Zielhardware steht noch aus.

## Steuerung Phase 0 (Test)
| Aktion | Taste |
|---|---|
| Würfel bewegen | Pfeiltasten / WASD |
| Springen | Leertaste |
| Debug-Overlay | F1 |
| Pause | P |
| Einzelschritt | O |
| Würfel zurücksetzen | R |

## Offene Entscheidungen
- [ ] E1 Klötzchen-Look bestätigen (Empfehlung: ja)
- [ ] E2 Endgültiger Titel (bis Release)
- [ ] E3 Gamepad ab MVP (Empfehlung: ja) – Gamepad ist in Phase 0 angebunden, aber nicht getestet (kein Gerät)
- [ ] E4 Sprachen DE + EN von Anfang an

## Nächste Aufgaben (Phase 1 – Bewegung & Kamera)
- [ ] Commit des Phase-0-Stands (auf Wunsch)
- [ ] Spezifikation `docs/specs/PLAYER_CONTROLLER.md` für Phase 1
- [ ] Klötzchenfigur, Gelenk-Hierarchie, Pose-System v1
- [ ] Kinematischer Character Controller (Rapier)
- [ ] Third-Person-Kamera mit Kollisionsvermeidung

## Bekannte Probleme
- Das Produktions-Bundle ist ca. 5 MB unkomprimiert (ca. 1,8 MB gzip), weil `@dimforge/rapier3d-compat` das WASM als Base64 einbettet. Vite meldet deshalb eine Warnung. Vor Phase 4 (Erst-Download < 25 MB, Ladezeit) prüfen, ob die Standard-Variante `@dimforge/rapier3d` mit separater WASM-Datei besser passt.
- Der Würfel bremst nicht gesondert ab; Bewegung ist als Test-Steuerung gedacht und wird in Phase 1 durch den Character Controller ersetzt.
- Sprung-Erkennung „am Boden" ist eine einfache Höhenprüfung, kein Raycast.

## Neue Abhängigkeiten (mit Begründung)
Laufzeit:
- `three` – 3D-Rendering (BAU §1).
- `@dimforge/rapier3d-compat` – Physik (BAU §1). Compat-Variante, damit das WASM ohne eigene Vite-Konfiguration funktioniert. Siehe Bekannte Probleme.
- `zod` – Validierung aller Daten in `src/data` (BAU §1, CLAUDE.md).
- `lil-gui` – Parameter-Panel im Debug-Overlay (BAU §1).
- `stats.js` – FPS-Anzeige im Debug-Overlay (BAU §1).

Entwicklung:
- `vite`, `typescript` – Build und Typprüfung (BAU §1).
- `vitest` – Unit-Tests (BAU §1).
- `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `eslint-config-prettier` – Linting (BAU §11, `npm run lint`).
- `prettier` – einheitliche Formatierung.
- `@types/three`, `@types/stats.js` – Typdefinitionen; `stats.js` bringt keine eigenen mit.

Noch nicht eingeführt (bewusst): `recast-navigation-js`, `howler`, `idb`, `@playwright/test` – kommen in den Phasen, für die sie gebraucht werden.
