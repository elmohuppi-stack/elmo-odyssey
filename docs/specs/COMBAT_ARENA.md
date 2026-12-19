# Spezifikation: Kampf-Arena (Phase 2, Meilenstein A)

Stand 19.12.2026 · Quellen: [PLAN.md](../PLAN.md) Phase 2, [GAME_DESIGN.md](../GAME_DESIGN.md) §4 und §5, [BAU.md](../BAU.md) §5 und §6.

## 1. Ziel und Abnahme

Der Kampf fühlt sich fair und lesbar an. Der Spieler kann Angriffen ausweichen, parieren und Gegner im Kampf halten. Der Meilenstein ist abgenommen, wenn die Tests aus PLAN.md bestehen:

| Test | Kriterium |
|---|---|
| Parieren | 5 Testspieler beschreiben das Timing als „fair" |
| Ausweichen | Rote Angriffe sind zuverlässig vermeidbar |
| Gruppe | Kampf gegen 4 Gegner ist schwer, aber gewinnbar ohne Glück |
| Gefühl | Mind. 3 von 5 Testern wollen eine zweite Runde |
| Technik | 60 FPS mit 8 Gegnern, keine Treffer durch Wände |

Die ersten drei Tests brauchen Menschen. Im Code prüfen wir: Telegraf-Timing gegen die Daten, Wandcheck, Gegnerzahl und Frame-Zeit.

## 2. Umfang dieses Schritts

Phase 2 ist groß. Wir setzen sie in zwei Schritten um. **Dieser Schritt (2a)** liefert den spielbaren Kern. **Schritt 2b** folgt danach.

| Inhalt | 2a (dieser Schritt) | 2b (später) |
|---|---|---|
| Leichte Kombo (3 Schläge) | ja | – |
| Schwerer Angriff | ja | – |
| Aufgeladener Angriff (Halten 0,8 s) | – | 2b |
| Ausweichen mit I-Frames, perfektes Ausweichen | ja | – |
| Parieren, Blocken, Konter | ja | – |
| Leben, Haltung, Adrenalin | ja | – |
| Fähigkeiten Stierstoß, Wirbel der Winde | – | 2b |
| Gegner Soldat, Schwerer Kämpfer | ja | – |
| Gegner Bogenschütze | – | 2b (braucht Projektile) |
| Combat Director v1 (Angriffs-Tokens) | ja | – |
| Telegrafie (weiß/rot), Hit-Stop, Kamera-Ruck | ja | – |
| Funken, Sounds | – | 2b (Platzhalter-Blitz ja) |
| Soft-Lock-on, Zielwechsel per Stick | Lock-on ja, Zielwechsel – | 2b |
| HUD v1 (Leben, Adrenalin, Gegnerleisten) | ja | – |
| Arena mit Wellen (2, 3, 4 Gegner, Mischwelle) | ja | – |

Eine Abweichung von GAME_DESIGN §4.2: Die Kombo hat **3** statt 4 Schläge, weil der dritte Schlag im Test schon genug Kombogefühl gibt. Die vierte Stufe ist in den Daten vorbereitet (Kettenlänge ist ein Wert).

## 3. Zustände

### 3.1 Spieler

Der Kampf läuft als eigene Ebene über der Bewegung. Die Bewegungszustände (idle … land) bleiben unverändert. Die Kampfebene hat diese Zustände:

| Zustand | Bedeutung |
|---|---|
| `free` | Kein Kampfzustand. Bewegung und Angriffsbeginn erlaubt |
| `attack` | Angriff in Vorlauf, Trefferzeit oder Nachlauf |
| `dodge` | Ausweichen (0,5 s), I-Frames in den ersten 0,2 s |
| `guard` | Blocken (Parierfenster abgelaufen, Taste gehalten) |
| `stagger` | Gegner nach erfolgreicher Parade (1,2 s) oder Haltung gebrochen (2 s) |
| `hurt` | Kurzer Treffer-Stun (0,25 s) bei Treffer ohne Blocken |
| `dead` | Leben auf 0, Figur liegt. Neustart über Wellen-Logik |

Während `attack` (außer Nachlauf nach dem Cancel-Fenster), `dodge`, `stagger`, `hurt` und `dead` sind keine neuen Angriffe erlaubt.

### 3.2 Angriffs-Timeline

Jeder Angriff hat drei Abschnitte:

1. **Vorlauf (`windup`)**: keine Treffer. Bei Gegnern Telegrafie.
2. **Trefferzeit (`active`)**: Hitbox aktiv. Jedes Ziel höchstens einmal pro Angriff.
3. **Nachlauf (`recovery`)**: Keine Treffer. Cancel-Fenster öffnen sich ab einem Anteil des Nachlaufs (`cancelInto`, Wert = Anteil von 0 bis 1).

Cancel nur im Nachlauf: `dodge` oder der nächste Schlag der Kombo. Kein Cancel im Vorlauf.

### 3.3 Kombo

- Schlag 1 → 2 → 3. Eingabe während des Nachlaufs ab `cancelInto.light` startet den nächsten Schlag.
- Nach dem dritten Schlag oder wenn die Kombo nicht fortgesetzt wird, läuft ein Kombo-Timeout von 0,6 s nach dem Nachlauf. Dann beginnt die Kette wieder bei Schlag 1.
- Der schwere Angriff (`heavy`) ist eigenständig und beendet die Kette.

## 4. Daten

Alle Werte stehen in JSON-Dateien mit Zod-Schema (`src/data/`). Im Code stehen keine Spielwerte.

### 4.1 `attacks.json`

Jeder Angriff, Spieler wie Gegner:

```json
{
  "id": "light1",
  "windup": 0.12, "active": 0.10, "recovery": 0.22,
  "cancelInto": { "dodge": 0.6, "light": 0.75 },
  "damage": 10, "stanceDamage": 5,
  "reach": { "radius": 0.35, "length": 1.8 },
  "parryable": true,
  "knockback": 0.4,
  "hitStop": 0.05,
  "pose": "slash"
}
```

- `parryable`: `true` = weißes Aufblitzen (parierbar). `false` = rot (nur ausweichen).
- `pose`: Name eines Clips in `animations.json`.
- Zusätzlich: `telegraph` wird aus `parryable` abgeleitet (weiß/rot), keine eigene Angabe.

### 4.2 `combat.json`

Spielerwerte: Leben, Haltung, Regeneration, Adrenalin, Ausweichen, Parieren, Blocken, Konter, Lock-on, Kombo-Kette, Angriffs-IDs (leichte Kette, schwerer Angriff).

### 4.3 `enemies.json`

Je Gegnertyp: Leben, Haltung, Geschwindigkeit, Erkennungsreichweite, Angriffsreichweite, Angriffs-IDs, Pausen zwischen Angriffen, Farbe des Tunikas.

### 4.4 `arena.json`

- `walls`: Boxen, die den Arena-Bereich begrenzen (40 × 40 m, Außenkante bei ±20 m).
- `spawnRing`: Radius und Winkel der Gegner-Spawnpunkte.
- `waves`: Liste von Wellen mit Gegnertypen.
- `maxAttackers`: Anzahl gleichzeitiger Angriffs-Tokens (Combat Director).

## 5. Treffer

### 5.1 Form

- **Angriffs-Hitbox**: Kapsel. Start an der Schulter/Hand des Angreifers, Ausrichtung entlang der Blickrichtung. Radius und Länge aus `reach`.
- **Hurtbox**: Kapsel des Ziels (wie der Körper-Collider).
- Überlappung: Abstand der beiden Kern-Segmente kleiner als Summe der Radien.

### 5.2 Wandcheck

Vor jedem Treffer wird ein Raycast von Angreifer-Mitte zu Ziel-Mitte geschickt. Trifft er vorher einen festen Körper (Welt, nicht Figuren), gibt es keinen Treffer. Damit gilt: keine Treffer durch Wände.

### 5.3 Auflösung (Reihenfolge)

1. Ziel hat I-Frames (Ausweichen, erste 0,2 s) → **Ausweichen**. Bei perfektem Ausweichen (letzte 0,15 s vor Treffer) zusätzlich Zeitlupe 0,8 s.
2. Angriff `parryable` und Ziel hat Paradefenster offen (Tastendruck höchstens 0,18 s vor Treffer) → **Parade**. Angreifer taumelt 1,2 s, Konterfenster für 1,2 s.
3. Ziel blockt (Haltung, mindestens 0,2 s gehalten) → **Block**: 30 % Schaden, Haltung −15 (Bei Haltung 0 → Stagger, wie bei Gegnern).
4. Sonst **Treffer**: Schaden, Haltung, Rückstoß, `hurt`-Stun 0,25 s.

Parade wird beim Treffer geprüft, nicht beim Tastendruck. Dadurch bleiben Frame-Schwankungen ohne Einfluss.

### 5.4 Konter

Erfolgreiche Parade öffnet ein Konterfenster von 1,2 s. Ein Angriff im Fenster gegen den Gegner macht 2,5-fachen Schaden und bricht seine Haltung.

## 6. Haltung, Leben, Adrenalin

- **Leben**: Spieler 100. Gegner je nach Typ (Soldat 40, Schwerer Kämpfer 90).
- **Haltung**: Spieler 100. Regeneriert nach 1,5 s ohne Schaden mit 12 pro Sekunde. Gegner haben Haltung nur, wenn ihr Typ sie hat (Schwerer Kämpfer). Voll gebrochen → `stagger` 2 s.
- **Adrenalin**: 4 Segmente (Wert 0 bis 4). Gewinn: Treffer +0,5, Parade +1, perfektes Ausweichen +1, Gegnerkill +1. Verbrauch durch Fähigkeiten in Schritt 2b.

## 7. Gegner

### 7.1 Typen (2a)

| Typ | Leben | Haltung | Angriffe | Telegrafie |
|---|---|---|---|---|
| Soldat | 40 | – | leichter Schlag, paarweise | weiß |
| Schwerer Kämpfer | 90 | 80 | schwerer Schlag | rot (nicht parierbar) |

Bogenschütze: Schritt 2b.

### 7.2 Zustände

`idle` (wartet, Spieler noch nicht in Reichweite) → `chase` (nähert sich bis Angriffsreichweite) → `windup` (Telegrafie, dreht zum Spieler, braucht Token) → `active` → `recovery` → zurück zu `chase`. Zusätzlich `stagger` (Parade oder Haltung) und `dead`.

Ein Gegner startet einen Angriff nur mit Token aus dem Combat Director. Erkannt wird der Spieler bei Distanz ≤ Erkennungsreichweite (Sicht und Geräusche folgen in Phase 3).

### 7.3 Combat Director v1

- Vergibt Angriffs-Tokens: höchstens `maxAttackers` gleichzeitig (Startwert 2).
- Token wird beim Start des Vorlaufs vergeben, beim Ende des Nachlaufs oder bei Tod freigegeben.
- Gegner ohne Token bleiben im Abstand (`chase` ohne Angriff, Kreisbewegung entfällt in 2a).

## 8. Lock-on

- Ein Ziel: nächster lebender Gegner innerhalb 10 m.
- Beim Angriffsbeginn dreht sich die Figur zum Ziel (sofern vorhanden).
- Zielwechsel per Stick ist Schritt 2b.

## 9. Trefferrückmeldung

- **Hit-Stop**: Simulation hält für `hitStop` (50 ms beim leichten Schlag, 80 ms beim schweren) an. Darstellung läuft weiter.
- **Kamera-Ruck**: kurzer, abklingender Versatz der Kamera (Amplitude und Dauer in `combat.json`).
- **Telegrafie**: Gegner-Tunika leuchtet im Vorlauf weiß (parierbar) oder rot (nicht parierbar), Stärke steigt zum Trefferzeitpunkt.
- **Funken, Sounds**: Schritt 2b. Platzhalter: Trefferflash der getroffenen Figur.

## 10. Steuerung (Vorschlag)

| Aktion | Tastatur/Maus | Gamepad |
|---|---|---|
| Leichter Angriff | Linksklick | RT |
| Schwerer Angriff | Rechtsklick | RB |
| Parieren (tippen) / Blocken (halten) | Q | LB |
| Ausweichen | E | X |

Ausweichen in Bewegungsrichtung; ohne Richtung nach hinten.

## 11. HUD v1

- Leben und Haltung unten links, Adrenalin als 4 Segmente.
- Gegnerleiste über jedem lebenden Gegner (Leben, bei Haltung zusätzlich Haltungsleiste).
- Kein Text-Feedback außer Wellennummer und „Gefallen" / „Sieg".

## 12. Arena und Wellen

- Arena 40 × 40 m innerhalb der Testwelt, begrenzt durch Wände bei ±20 m.
- Wellen (Startwert): 1: 2 Soldaten · 2: 3 Soldaten · 3: 4 Soldaten · 4: 2 Soldaten + 1 Schwerer Kämpfer · 5: Mischwelle aus 4 Gegnern.
- Gegner spawnen auf einem Ring (Radius 11 m) um den Startpunkt des Spielers. So beginnen alle in Erkennungsreichweite (14 m).
- Nächste Welle 2 s nach der letzten Niederlage. Nach der letzten Welle: „Sieg".
- Tod: Neustart am Spawn mit voller Gesundheit, Welle beginnt neu.

## 13. Architektur

Die Logik ist rein (ohne Three.js) und in `src/combat/`. Die Anbindung an Physik und Darstellung liegt in `src/combat/` (Abfragen) und `src/figure/` bzw. `src/ui/`.

| Modul | Verantwortung |
|---|---|
| `combat/AttackTimeline.ts` | Phasen eines Angriffs, Cancel-Fenster, Trefferliste |
| `combat/Combo.ts` | Kettenzustand (Schlag 1–3), Timeout |
| `combat/Dodge.ts` | Ausweichen: Dauer, I-Frames, perfektes Fenster |
| `combat/Defense.ts` | Paradefenster, Blockzustand |
| `combat/DamageResolver.ts` | Reihenfolge aus §5.3, Ergebnis eines Treffers |
| `combat/Vitals.ts` | Leben, Haltung, Regeneration |
| `combat/Adrenaline.ts` | Segmente, Gewinn |
| `combat/HitGeometry.ts` | Kapsel-Kapsel-Abstand |
| `combat/Director.ts` | Angriffs-Tokens |
| `combat/Waves.ts` | Wellenfolge |
| `enemy/EnemyBrain.ts` | Gegner-Zustandsmaschine |
| `enemy/Enemy.ts` | Körper, Figur, Werte eines Gegners |
| `combat/CombatWorld.ts` | Verbindet Spieler und Gegner, prüft Treffer (Raycast) |
| `combat/Hitstop.ts` | Simulationspause bei Treffern |
| `ui/Hud.ts` | HUD (liest Zustand, sendet nichts) |

## 14. Tests

Unit-Tests (Vitest) für alle reinen Module: Angriffs-Timeline, Kombo, Ausweichen (I-Frames, perfektes Fenster), Parade-Fenster und Auflösung, Blocken, Haltung, Adrenalin, Kapsel-Abstand, Director-Tokens, Wellenfolge, Gegnerzustände. Schema-Tests für alle neuen JSON-Dateien. Die Raycast-Anbindung und das HUD prüfen wir im Browser.

## 15. Offene Punkte und Vereinfachungen (2a)

- Gegner blockieren sich nicht gegenseitig (kinematische Körper ohne Gegnerkollision).
- Keine Kreisbewegung um den Spieler (Director nur über Tokens).
- Sichtlinie für Erkennung nur über Distanz, nicht über Wände (Phase 3).
- Kein Sound, keine Funken (Platzhalter-Flash).
- 60 FPS mit 8 Gegnern wird gemessen, nicht erwartet.
