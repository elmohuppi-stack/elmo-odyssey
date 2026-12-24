# Spezifikation: KI & Stealth (Phase 3)

Stand 24.12.2026 · Status: **freigegeben am 24.12.2026** (F1 bis F4 wie vorgeschlagen), K1 bis K3 umgesetzt, K4 bis K6 offen (nach K3 spielen und entscheiden) · Quellen: [PLAN.md](../PLAN.md) Phase 3, [GAME_DESIGN.md](../GAME_DESIGN.md) §5 und §6, [BAU.md](../BAU.md) §6, [WORLD_KIT.md](WORLD_KIT.md) §7.

## 1. Ziel und Abnahme

Der Wachposten am Kalos-Strand lässt sich auf drei Wegen angehen: offen kämpfen, einzeln ausschalten oder ganz unentdeckt durchqueren.

| Test | Kriterium |
|---|---|
| Unentdeckt | Vom Posteneingang bis zur Truhenstelle hinter dem Hauptmann kommt man ohne Erkennung |
| Alarm | Nach Alarm suchen die Wachen dort, wo sie den Spieler zuletzt wahrgenommen haben, nicht an seiner echten Position |
| Lesbarkeit | Man sieht, wer Verdacht schöpft und wie lange noch Zeit bleibt |
| Wege | Keine Wache bleibt auf Patrouille oder Verfolgung länger als 3 s an einer Mauer hängen |
| Debug | F1 zeigt Sichtkegel, Geräuschradien, Zustände und Pfade |

## 2. Umfang

**Enthalten:** Wegfindung, Patrouillen, Sicht und Gehör, Wachsamkeitszustände, Schleichen, Verstecke, Steinwurf, Attentate, Alarm mit Signalhorn und Verstärkung, Umbau des Wachpostens.

**Nicht enthalten:** Bogenschütze, Tag/Nacht, Diebstahl und Kopfgeld, Leichen tragen, neue Gegnermodelle, Speichern.

**Unverändert:** Arena und Duell. Dort erkennen Gegner den Spieler wie bisher sofort.

## 3. Wachsamkeit

```
patrol → suspicious → search → return → patrol
             ↓           ↓
           alert ──→ combat ──(Sicht verloren)──→ search
```

| Zustand | Verhalten | Ende |
|---|---|---|
| `patrol` | Route oder Standposten mit Blickwechseln | Erkennung ≥ 0,4 oder Geräusch |
| `suspicious` | Stehen, zum Reiz drehen | Erkennung 1 → `alert`; 3 s ohne Reiz → `patrol`; bei Geräusch → `search` |
| `search` | Zur letzten bekannten Stelle gehen, dort 2 bis 3 Punkte absuchen | 20 s ohne Reiz → `return` |
| `return` | Zum Posten zurück | Angekommen → `patrol` |
| `alert` | 0,8 s Ruf (abbrechbar durch Attentat oder Treffer), meldet an Gruppe | → `combat` |
| `combat` | Bisheriges Kampfverhalten (`EnemyBrain`, Director) | 5 s ohne Sicht → `search` |

Nach einem Alarm bleibt eine Wache **wachsam**: Die Erkennung füllt sich 1,5-mal schneller, bis der Spieler den Posten verlässt (`despawnDistance`).

Eine ahnungslose Wache ruft nach dem ersten Treffer; ein weiterer Treffer unterbricht den Ruf, dann kämpft sie ohne ihn.

## 4. Wahrnehmung

**Sicht** (höchstens 10-mal je Sekunde und Gegner, zeitlich versetzt):

- Kegel 110°, Reichweite 20 m, Sichtlinie per Raycast auf Kopf und Rumpf.
- Die Erkennung (0 bis 1) füllt sich schneller, je näher und je zentraler der Spieler ist: 0,4 s bei 3 m, 2,5 s am Rand der Reichweite.
- Ducken halbiert die Reichweite. Im Versteck (§6) ist der Spieler ab 2 m unsichtbar.
- Ohne Sicht sinkt die Erkennung in 3 s auf 0.

**Gehör** (Ereignisse mit Ort und Radius, ohne Sichtlinie):

| Geräusch | Radius |
|---|---|
| Schleichen | 0 m |
| Gehen | 3 m |
| Laufen | 7 m |
| Sprinten | 12 m |
| Landung | 8 m |
| Steinaufschlag | 10 m |
| Kiste oder Amphore zerbricht | 15 m |
| Kampf | 25 m |

Alle Zahlen sind Startwerte in `src/data/stealth.json`.

## 5. Anzeige

- Über der Wache ein Bogen, der sich füllt: weiß → gelb → rot. „?“ bei `suspicious` und `search`, „!“ bei `alert` (bestehende `figure/StatusMarker.ts` erweitern).
- Am Bildschirmrand ein Pfeil zur Wache, die gerade Verdacht schöpft und nicht im Bild ist.
- Beim Schleichen im Versteck ein kurzer Hinweis „Verborgen“.

## 6. Schleichen und Verstecke

- **Ducken** (C / Strg / B, einmal tippen ein, noch einmal aus; Springen und Sprinten richten auf) ist Schleichen: 1,8 m/s, lautlos, halbe Sichtweite. Die Figur braucht eine geduckte Haltung beim Gehen. Die Kollisionskapsel bleibt gleich, niedrige Durchgänge gibt es nicht.
- **Verstecke** sind markierte Flächen in `kalos.json` (hohes Gras, Heuhaufen) mit eigenem, gut erkennbarem Aussehen. Verborgen ist, wer geduckt darin ist und beim Hineingehen nicht gesehen wurde.
- **Stein werfen:** Taste T (Gamepad LT). Wurf in Blickrichtung der Kamera bis 15 m, Zielring am Boden beim Halten, Abklingzeit 2 s, unbegrenzt viele Steine.

## 7. Attentate

- Bedingung: Wache nicht in `combat`, Abstand ≤ 1,8 m, und entweder von hinten (±60°), aus einem Versteck oder von oben (≥ 2 m Höhe).
- Auslösen mit **X** (Gamepad Y, „Benutzen“). Ein Hinweis erscheint, wenn es möglich ist.
- Soldat und Schwerer Kämpfer: tödlich. Hauptmann: 60 % Leben, danach Alarm.
- Dauer 0,9 s, die Figur ist in dieser Zeit gebunden. Lautlos, aber sichtbar: Andere Wachen mit Sicht darauf schlagen Alarm.
- Die besiegte Wache zerfällt wie im Kampf, **ihr Helm bleibt liegen**. Eine Wache, die ihn sieht, geht in `suspicious`.

## 8. Alarm

- Der Ruf alarmiert alle Wachen der Gruppe im Umkreis von 15 m.
- Eine Wache läuft zum **Signalhorn** und bläst es (2 s). Danach ist der ganze Posten alarmiert und **zwei Verstärkungen** kommen aus dem Wachhaus, einmal je Besuch.
- Das Horn kann vorher zerstört werden (neuer Eintrag in `breakables.json`).
- Alarm wirkt nur innerhalb des Standorts. 45 s ohne Sicht: alle kehren zurück.
- Stirbt der Spieler oder verlässt er den Posten, setzt sich alles außer besiegten Wachen zurück.

## 9. Wachposten

- 7 Wachen: 2 auf Patrouille außen, 1 auf Patrouille im Hof, 1 auf dem Turm (Standposten, weiter Blick), 1 Schwerer am Haupttor, 1 Soldat beim Horn, der Hauptmann hinten.
- Drei Zugänge: Haupttor (zerstörbar, laut), Seitentor, Klettern an der Rückwand.
- 4 Verstecke, mindestens eines an jedem Zugang.
- Die übrigen Posten der Insel bekommen Wahrnehmung mit Standposten, keine Patrouillen und kein Horn.

## 10. Wegfindung

- **Eigenes Raster statt recast** (Vorschlag, Entscheidung F1): A* auf den Geländezellen, gesperrt durch die Kollisionsquader der Bauwerke, mit Höhenstufen wie in der Figur-Physik. Der Erreichbarkeitstest in `tests/unit/island.test.ts` arbeitet schon so ähnlich.
- Gründe: keine neue WASM-Abhängigkeit, ohne Browser testbar, Gelände ist ohnehin gestuft, höchstens 12 aktive Gegner.
- Grenze: eine Höhe je Zelle. Wachen auf dem Turm bleiben dort stehen; wer den Spieler dort oben jagt, wartet unten.
- Zwei Knoten je Geländezelle und Richtung (0,8 m), sonst rutschen dünne Mauern zwischen die Knoten.
- Raster der ganzen Insel einmal beim Laden. Zerbrochene Tore geben ihre Zellen frei. Pfade werden höchstens alle 0,5 s neu berechnet.

## 11. Architektur

| Datei | Aufgabe |
|---|---|
| `ai/NavGrid.ts`, `ai/PathFinder.ts` | Begehbarkeit und A* (rein) |
| `ai/Perception.ts` | Sicht und Gehör, Raycast als übergebene Funktion (rein) |
| `ai/Awareness.ts` | Zustandsmaschine aus §3 (rein) |
| `ai/Patrol.ts` | Routen und Standposten (rein) |
| `ai/AlertSystem.ts` | Gruppe, Horn, Verstärkung (rein) |
| `stealth/NoiseEvents.ts`, `Hiding.ts`, `Assassination.ts`, `StoneThrow.ts` | Regeln des Spielers (rein) |
| `rendering/StealthView.ts`, `ui/StealthHud.ts` | Anzeige, liest nur |
| `debug/AiDebug.ts` | Sichtkegel, Radien, Pfade |

`enemy/Enemy.ts` und `core/Game.ts` sind bereits nahe an 400 Zeilen. Bewegung und Wachsamkeit kommen in eigene Klassen, nicht in diese Dateien. Vor dem ersten Code wird BAU.md §3 und §6 angepasst (Raster statt recast, neue Dateien).

Daten mit Zod-Schema: `data/stealth.json` (Sicht, Gehör, Zeiten, Attentat, Wurf). Routen, Verstecke, Horn und Gruppe stehen in `kalos.json`.

## 12. Schritte

Jeder Schritt ist einzeln spielbar, mit grünen Tests und Lint.

| Schritt | Inhalt | Prüfbar im Spiel |
|---|---|---|
| **K1** | Wegfindung und Patrouillen | Wachen laufen Runden und verfolgen um Mauern |
| **K2** | Sicht, Gehör, Zustände, Anzeige, Debug | Man wird bemerkt, gesucht, vergessen |
| **K3** | Schleichen und Verstecke | Vorbeischleichen ist möglich |
| **K4** | Attentate | Wachen lassen sich einzeln ausschalten |
| **K5** | Steinwurf, Horn, Verstärkung, Helmspur | Ablenken und Alarm |
| **K6** | Wachposten umbauen, Abstimmung | Abnahme aus §1 |

Nach **K3** wird gespielt und entschieden, ob Schleichen Spaß macht, bevor K4 bis K6 folgen.

## 13. Entscheidungen (am 24.12.2026 wie vorgeschlagen)

| Nr. | Frage | Vorschlag |
|---|---|---|
| F1 | Wegfindung: eigenes Raster oder recast-navigation-js (laut BAU)? | Eigenes Raster |
| F2 | Tasten: Attentat auf X, Stein auf T? (GAME_DESIGN nennt E, das ist jetzt Ausweichen) | Ja |
| F3 | Attentat auf den Hauptmann: 60 % Leben statt tödlich? | 60 % |
| F4 | Wahrnehmung auch an den anderen Posten der Insel? | Ja, ohne Patrouillen und Horn |

## 14. Risiken

- Stealth wirkt unfair, wenn man nicht sieht, warum man entdeckt wurde. Deshalb kommt die Anzeige schon in K2.
- Der Posten wurde für Kampf gebaut. Sichtschutz und Verstecke brauchen in K6 wahrscheinlich Umbauten.
- Raycasts je Wache und Takt kosten Zeit: versetzt prüfen und erst nach Distanz- und Winkeltest.
