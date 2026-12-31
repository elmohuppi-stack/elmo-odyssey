# Pelagos

*Codename `elmo-odyssey`* – ein Open-World-Action-RPG im antiken Griechenland, gebaut aus Spielzeugsteinen. Läuft direkt im Browser.

> Status: **Phase 0 (Fundament) umgesetzt** – Würfel auf Ebene mit Physik, Debug-Overlay (F1). Nächste Phase: Bewegung & Kamera (siehe [docs/PLAN.md](docs/PLAN.md)).

## Worum geht's?

Du bist Nikos, ein junger Söldner, gestrandet auf einer Inselgruppe zwischen zwei verfeindeten Stadtstaaten. Kämpfe mit Timing (Parieren, Ausweichen, Kontern), schleiche dich in Festungen, klettere auf Tempel, erkunde Höhlen und Wracks – und stelle dich den Kreaturen alter Mythen.

- Action-Kampf mit lesbaren Gegnerangriffen und Spezialfähigkeiten
- Stealth mit Attentaten, Verstecken und Alarmsystem
- Freie Erkundung, Klettern, Aussichtspunkte, Schiffsreisen
- Beute, Ausrüstung (sichtbar an der Figur), Fähigkeitsbäume
- Klötzchen-Welt mit zerstörbaren Objekten
- Desktop-Browser, Tastatur/Maus und Gamepad

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [docs/VISION.md](docs/VISION.md) | Vision, Säulen, Zielgruppe, Erfolgskriterien |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Vollständiges Spieldesign |
| [docs/PLAN.md](docs/PLAN.md) | Phasen, Meilensteine, Risiken |
| [docs/BAU.md](docs/BAU.md) | Technische Architektur, Projektstruktur, Bauregeln |
| [docs/REVIEW.md](docs/REVIEW.md) | Prüfung des Ursprungskonzepts und Änderungen |
| [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) | Aktueller Stand, offene Aufgaben, Fehler |
| [CLAUDE.md](CLAUDE.md) | Regeln für KI-Assistenten |

## Technik

Three.js · TypeScript · Vite · Rapier (Physik) · recast-navigation-js · Zod · IndexedDB

## Voraussetzungen

- Node.js 22 LTS oder neuer
- Aktueller Desktop-Browser mit WebGL2 (Chrome, Edge, Firefox, Safari)
- Für Assets: Blender 4.x

## Loslegen


```bash
npm install
```

```bash
npm run dev
```

Danach http://localhost:5173 öffnen. Weitere Befehle (Tests, Build, Asset-Pipeline) in [docs/BAU.md](docs/BAU.md) §11.

## Steuerung (Kurzfassung)

| Aktion | Taste |
|---|---|
| Bewegen / Kamera | WASD / Maus |
| Leichter / schwerer Angriff | LMB oder F / halten oder G |
| Parieren / Blocken | Q oder RMB tippen / halten |
| Ausweichen / Springen | Leertaste |
| Sprinten / Ducken | Shift / C |
| Waffe ziehen / wegstecken | R |
| Benutzen | E |
| Fähigkeiten | 1–4 |

Vollständige Belegung inkl. Gamepad: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) §3.

## Handy

Auf Touch-Geräten blendet `public/touch.js` eine Steuerung ein: Stick links, rechts wischen zum Umsehen, Knöpfe für die Aktionen. Sie erzeugt Tasten- und Mausereignisse und bildet die Maus-Sperre nach, der Spielcode bleibt unverändert. Die Belegung steht oben in der Datei. Am Desktop mit `?touch=1` testen. Wer Tasten ändert oder hinzufügt, führt sie dort nach.

## Rechtliches

Eigenständiges Projekt. Keine Verbindung zu Ubisoft, LEGO oder PLAYMOBIL. Alle Namen, Figuren und Assets sind eigene Werke oder in [docs/ASSETS_LICENSES.md](docs/ASSETS_LICENSES.md) mit Lizenz aufgeführt.
