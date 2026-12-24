# Spezifikation: Kampfbewegungen (Duell-Probe)

Status: **freigegeben am 24.12.2026** (Vorschlag B), Umsetzung als Probe auf dem Branch `duell-probe`. Ersetzt in [COMBAT_ANIMATION.md](COMBAT_ANIMATION.md) §1 den Satz „Skinning und Fremdmodelle sind ausgeschlossen“ für **Bewegungsdaten**: Fremde Figuren und Skinning bleiben ausgeschlossen, übertragene Bewegungen mit CC0-Lizenz sind erlaubt.

## 1. Anlass und Ziel

Der Kampf wirkt statisch: In keinem Angriff bewegen sich die Beine, der Spieler steht beim Schlag still, jeder Gegnertyp hat einen Angriff und wartet nur. Die Probe zeigt im Duell gegen einen einzelnen Gegner, ob Ganzkörper-Bewegungen und situationsabhängige Angriffe Spaß machen. Danach entscheidet der Auftraggeber: weiter mit Gruppen (B), zurück zu Handarbeit (A) oder neue Figuren (C).

## 2. Umfang

- Übertragung fertiger Bewegungen auf unsere starre Spielzeugfigur, dazu Fußgelenke und sportlichere Proportionen.
- Spieler: 3er-Kombo, schwerer Hieb, Sprunghieb, Ausfallstoß, Hieb aus dem Ausweichen, Tritt, Schildstoß, Drehhieb, Konter, Finisher.
- Kampfstellung: In Gegnernähe blickt die Figur zum Gegner und läuft seitwärts und rückwärts.
- Gegner: mehrere Angriffe, Umkreisen, Blocken, Antäuschen.
- Modus „Duell“ (`?modus=duell`, Knopf im Pausenmenü). Die Arena bleibt und nutzt dieselben Bewegungen.

Nicht enthalten: neue Waffenarten, Sound, Gruppentaktik, Abstimmung der Arena-Wellen.

## 3. Übertragung der Bewegungen

`tools/bakeMotions.js` liest die GLB-Dateien der CC0-Pakete (nicht im Repository, Quellen in `ASSETS_LICENSES.md`) und schreibt `src/data/motions.json`. Welche Clips übernommen werden, steht in `tools/motions.config.json`.

- Beide Quellen stehen in T-Pose. Je Gelenk wird die Welt-Drehung gegenüber der Ruhehaltung übernommen, in unsere Blickrichtung (−Z) gedreht und in Winkel relativ zum Eltern-Gelenk umgerechnet.
- Die Klinge folgt der Faust (quer zum Unterarm), nicht mehr der Armlinie. Der Schild hängt an der linken Hand.
- Unsere Beine sind anders lang als die der Quelle. Der Umrechner setzt die Beckenhöhe so, dass die tiefste Sohle dieselbe Höhe über dem Boden hat wie in der Quelle. Liegende Clips (`ground: "hips"`) folgen der Beckenhöhe der Quelle.
- Die Maße stehen in `look.json` → `figures.proportions`. Nach einer Änderung muss neu umgerechnet werden; ein Test vergleicht die Maße.

## 4. Angriffe

- Ein Angriff nennt den Clip (`pose`) und optional den Ausschnitt `clip: { from, hit, to }`. Die Darstellung staucht den Ausschnitt so, dass `hit` genau am Beginn der Trefferzeit liegt. **Die Simulation bleibt maßgeblich.**
- `lunge: { from, to, distance }` bewegt den Angreifer in Blickrichtung. Vor dem Ziel endet der Schritt bei `lungeGap`.
- `radial: true` trifft rundum, `guardBreak: true` durchbricht einen Block.

### Auswahl (Daten: `combat.json` → `player.moves`)
Die erste passende Regel gewinnt, sonst gilt Kombo bzw. schwerer Hieb.

| Situation | Leicht | Schwer |
|---|---|---|
| Gegner liegt (Haltung gebrochen) | Finisher | Finisher |
| Konter-Fenster nach Parade oder Blockbruch | Konter | Konter |
| Eigener Block gehalten | Schildstoß | Schildstoß |
| Gerade ausgewichen | Hieb aus der Bewegung | Hieb aus der Bewegung |
| Gegner blockt | Kombo (wird geblockt) | Tritt (bricht den Block) |
| Mehrere Gegner nah | Kombo | Drehhieb |
| Gegner weiter weg | Sprunghieb | Ausfallstoß |

Tastendrücke werden kurz gepuffert (`inputBufferSeconds`), damit Kombos ohne exaktes Timing gelingen.

## 5. Gegner

- `attacks`: Liste mit Gewicht und Entfernungsbereich. Nach jedem Angriff wird der nächste geplant.
- `footwork`: Umkreisen auf Abstand, solange kein Angriff ansteht.
- `guard`: Chance, einen Angriff des Spielers zu blocken. Leichte Treffer prallen ab.
- `feintChance`: Der Gegner bricht das Ausholen ab und greift kurz danach wirklich an.

Zufall kommt aus `core/Random.ts` mit festem Seed je Gegner.

## 6. Abnahme

| Kriterium | Abnahme |
|---|---|
| Vielfalt | Alle zwölf Spielerangriffe lassen sich im Duell bzw. in der Arena auslösen |
| Kontakt | Füße stehen am Boden, Treffer und Klinge fallen zusammen |
| Lesbarkeit | „!“ und Leuchten vor jedem Gegnerangriff bleiben erhalten |
| Technik | Lint und Tests grün, keine neuen Konsolenfehler, Draw Calls < 300 |
| Gefühl | Urteil des Auftraggebers |
