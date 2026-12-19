# CLAUDE.md – Regeln für KI-Assistenten

Projekt: Browser-Action-RPG „Pelagos" (Three.js, TypeScript, Vite, Rapier).

## Vor jeder Aufgabe lesen
1. `docs/DEVELOPMENT_STATUS.md` – aktueller Stand
2. Die passende Spezifikation in `docs/specs/` (falls vorhanden)
3. `docs/BAU.md` – Architektur und Schnittstellen sind verbindlich

## Regeln
- TypeScript strict, keine `any` ohne Kommentar.
- Ein Auftrag = ein System. Keine Architekturänderung nebenbei; erst `docs/BAU.md` anpassen, dann Code.
- Keine Spielwerte im Code – alles in `src/data/*.json` mit Zod-Schema.
- Simulation und Rendering trennen; Spiellogik möglichst ohne Three.js und mit Vitest-Tests.
- UI liest Zustand und sendet Befehle, verändert nie direkt Spielobjekte.
- Dateien < ~400 Zeilen, eine Verantwortung pro Klasse.
- Keine neuen Abhängigkeiten ohne Begründung in `docs/DEVELOPMENT_STATUS.md`.
- Keine fremden Marken, Spielnamen, Figuren oder Assets (kein Ubisoft/LEGO/PLAYMOBIL-Material). Fremd-Assets nur mit Lizenz, eingetragen in `docs/ASSETS_LICENSES.md`.
- Neue Ideen außerhalb des aktuellen Meilensteins → `docs/IDEAS.md`, nicht umsetzen.

## Definition of Done
`npm run lint` und `npm test` grün, keine neuen Konsolenfehler, im Browser gespielt, `docs/DEVELOPMENT_STATUS.md` aktualisiert.
