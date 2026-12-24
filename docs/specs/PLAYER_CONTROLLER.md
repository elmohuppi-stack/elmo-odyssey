# Spezifikation: Spielfigur, Bewegung, Kamera (Phase 1)

Stand 19.12.2026 · Gehört zu [PLAN.md](../PLAN.md) Phase 1 · Architektur gemäß [BAU.md](../BAU.md) §2, §4, §7.

## 1. Ziel

Eine Klötzchenfigur läuft präzise durch eine Testwelt mit Rampen, Treppen, Mauern, engen Gängen und Säulen. Die Figur wird über Tastatur und Gamepad gesteuert. Die Third-Person-Kamera folgt ihr und schneidet keine Wände.

**Nicht Teil von Phase 1:** Kampf, Ziehen von Waffen, Klettern über markierte Kanten (Phase 4), Schwimmen, Ducken als Schleichen (Phase 3), Lock-on.

## 2. Begriffe

- **Figur (Körper):** Capsule-Collider, 1,8 m hoch, Radius 0,3 m. Ursprung des Körpers liegt in der Mitte der Capsule, die Füße sind bei `y − 0,9`.
- **Boden:** Oberseite der Ebene bei `y = 0`.
- **Frame-Takt:** 60 Hz fest (siehe `config.json`). Alle Bewegungsentscheidungen laufen in `fixedUpdate`.

## 3. Bewegungsmodell

### 3.1 Zustände

`idle · walk · run · sprint · crouch · jump · fall · land` · seit Phase 4 dazu `climb · swim · tread` (siehe [WORLD_KIT.md](WORLD_KIT.md) §9 und §10)

Die Zustandsmaschine ist rein logisch (ohne Three.js, ohne Rapier) und wird aus Boden-Flag, Geschwindigkeit, vertikaler Geschwindigkeit und Eingaben abgeleitet. Übergänge:

| Von | Nach | Bedingung |
|---|---|---|
| idle | walk | Eingabe > Totzone und Geschwindigkeit < walk-Schwelle |
| walk/run/sprint | idle | Eingabe 0 und Horizontalgeschwindigkeit < 0,2 m/s |
| walk ↔ run ↔ sprint | | nach Eingabestärke und Sprint-Taste |
| * (Boden) | crouch | Ducken-Taste gehalten (Haltezustand, kein Umschalten) |
| Boden | jump | Sprung ausgelöst (Coyote-Time und Sprungpuffer gelten) |
| jump | fall | vertikale Geschwindigkeit < 0 |
| fall/jump | land | Boden berührt; `land` dauert 0,18 s, danach idle/walk |

### 3.2 Werte

Alle Werte stehen in `src/data/player.json` und werden mit Zod validiert. Keine Zahl davon steht im Code.

| Wert | Startwert | Bedeutung |
|---|---|---|
| `walkSpeed` | 3,0 m/s | Gehen |
| `runSpeed` | 5,5 m/s | Laufen |
| `sprintSpeed` | 8,0 m/s | Sprinten (Shift / L3) |
| `crouchSpeed` | 1,8 m/s | Ducken-Bewegung |
| `groundAcceleration` | 25 m/s² | Beschleunigung am Boden |
| `airAcceleration` | 8 m/s² | Lenkbarkeit in der Luft |
| `gravity` | 22 m/s² | Eigene Fallbeschleunigung der Figur (wirkt auf die vertikale Komponente) |
| `jumpHeight` | 1,3 m | Sprunghöhe; Anfangsgeschwindigkeit = √(2·g·h) |
| `coyoteTime` | 0,12 s | Sprung noch kurz nach Verlassen einer Kante erlaubt |
| `jumpBufferTime` | 0,12 s | Sprungtaste kurz vor der Landung wird gespeichert |
| `stepHeight` | 0,48 m | Automatisch überstiegene Stufen (Autostep) |
| `stepMinWidth` | 0,3 m | Mindestbreite der Stufenkante |
| `maxSlopeClimbDeg` | 40° | Steigung, die begehbar ist |
| `minSlopeSlideDeg` | 50° | Ab dieser Steigung rutscht die Figur |
| `snapToGround` | 0,3 m | Zieht die Figur auf Rampen am Boden |
| `turnSpeedDeg` | 720°/s | Drehung der Figur zur Bewegungsrichtung |

### 3.3 Eingabe

- Bewegungsvektor = Aktionen `moveLeft/moveRight/moveForward/moveBack` (Tastatur) bzw. linker Stick (Gamepad, mit Totzone aus `controls.json`).
- Bewegung ist **relativ zur Kamera**: Vorwärts ist die Blickrichtung der Kamera auf der Ebene.
- Geschwindigkeitsstufe: Eingabestärke < 0,6 → walk; sonst run. Sprinten (Aktion `sprint`) → sprint, nur wenn Eingabe > 0,6.
- Ducken (Aktion `crouch`): Zustand `crouch`, solange gehalten. Bewegung mit `crouchSpeed`. Die Körperhöhe ändert sich in Phase 1 nicht (siehe §7).
- Sprung (Aktion `jump`): wird als Befehl gepuffert (Sprungpuffer).

## 4. Physik

- Die Figur ist ein **kinematischer Character Controller** (Rapier `KinematicCharacterController`) auf einem kinematisch positionsbasierten Körper. Rapier löst Kollisionen auf; die Figur wird nicht dynamisch simuliert.
- Die vertikale Bewegung (Sprung, Fallen) berechnet die Figur selbst. Die Fallbeschleunigung `gravity` gilt nur für die Figur, nicht für die Welt.
- Stufen: Autostep mit `stepHeight` und `stepMinWidth`, dazu ein eigener zweiter Versuch (`CharacterBody.stepUp`), weil Rapiers Autostep an manchen Kanten hängen bleibt. Rampen: `maxSlopeClimbDeg`, plus `snapToGround`, damit die Figur auf Rampen am Boden bleibt.
- Bodenprüfung: `computedGrounded()` des Controllers. Ein eigener Zähler (Coyote-Time) überbrückt kurze Lücken.

## 5. Kamera

### 5.1 Grundlagen (Modus „explore")

- Third Person, Schulterperspektive. Blickpunkt auf Höhe `height` über den Füßen, seitlich um `shoulderOffset` versetzt.
- Abstand `distance` (Startwert 4,5 m).
- Mausbewegung (bei gesperrtem Mauszeiger) oder rechter Stick drehen Gierwinkel und Neigung.
- Neigung zwischen −20° und 60°.
- Folgen: exponentielle Glättung der Zielposition.

### 5.2 Wandkollision

- Von Blickpunkt zur Wunschposition wird eine **Kugel** (Spherecast, Radius `collisionRadius` = 0,2 m) geschickt.
- Trifft sie etwas, wird die Kamera bis knapp davor geschoben (Abstand `collisionMargin` = 0,1 m).
- Minimaler Abstand `minDistance` = 0,8 m. In engen Räumen rückt die Kamera also nah an die Figur.
- Die Kamera zieht schnell näher (Glättung 15/s) und langsam zurück (Glättung 4/s), damit sie nicht zittert.
- Die Figur selbst wird beim Kameraabfragen ausgeschlossen (Filter).

### 5.3 Kameramodi (Grundgerüst)

Jeder Modus ist eine Datenzeile in `src/data/camera.json`:

| Modus | Abstand | Höhe | Schulter | Status Phase 1 |
|---|---|---|---|---|
| explore | 4,5 m | 1,6 m | 0,6 m | aktiv |
| combat | 5,5 m | 1,8 m | 0,8 m | Daten, nicht aktiv (Phase 2) |
| climb | 3,5 m | 1,0 m | 0,4 m | Daten, nicht aktiv (Phase 4) |
| ship | 9,0 m | 3,0 m | 0,0 m | Daten, nicht aktiv (Phase 6) |
| assassination | 2,5 m | 1,4 m | 0,5 m | Daten, nicht aktiv (Phase 3) |

Moduswechsel überblenden die Parameter über 0,4 s.

## 6. Figur und Animation

### 6.1 Gelenk-Hierarchie

```
root (Körper-Ursprung, Mitte der Capsule)
└── hips (Höhe, Schwung)
    ├── torso  (Neigung, Drehung)
    │   ├── head
    │   ├── armL
    │   └── armR
    ├── legL
    └── legR
```

Jedes Teil ist ein Quader oder Zylinder ohne Skinning (BAU §7, GAME_DESIGN §2.1).

### 6.2 Pose-Daten

Eine Pose ist eine Liste von Winkeln (Grad, Euler XYZ) je Gelenk plus Höhenversatz der Hüfte:

```json
{ "hips": { "y": 0 }, "torso": [0, 0, 0], "head": [0, 0, 0],
  "armL": [0, 0, 0], "armR": [0, 0, 0], "legL": [0, 0, 0], "legR": [0, 0, 0] }
```

Ein Clip besteht aus Keyframes mit Zeitstempel (Sekunden) und Pose. Er ist optional zyklisch.

### 6.3 Animator

- Spielt den Clip des aktuellen Zustands ab (Zustand → Clip, in `src/data/animations.json`).
- Überblendung beim Zustandswechsel: 0,12 s lineare Mischung der Gelenkwinkel zwischen altem und neuem Clip.
- Zwischen Keyframes linear interpolieren.
- Die Figur dreht sich zur Bewegungsrichtung (Drehgeschwindigkeit `turnSpeedDeg`).

### 6.4 Clips (Phase 1)

`idle · walk · run · sprint · crouch · jump · fall · land` – je ein Clip, Zyklen für walk/run/sprint/idle/crouch, einmalige Clips für jump/fall/land.

## 7. Bekannte Vereinfachungen (Phase 1)

- Ducken ändert die Körperhöhe (Collider) nicht. Enge Räume mit geduckter Figur werden erst mit Schleichen (Phase 3) relevant.
- Keine Zustandswechsel durch Schwimmen, Klettern oder Kampf (in Phase 4 nachgezogen, WORLD_KIT §9 und §10).
- Kamera-Lock-on fehlt (Phase 2).

## 8. Testwelt (Phase 1)

Die Testwelt ist ein Datensatz in `src/data/testWorld.json`:

- Ebene 60 × 60 m.
- Rampe mit ca. 11° Steigung (4 m lang, 0,8 m hoch, begehbar).
- Hügel mit 35° Steigung (begehbar, unter `maxSlopeClimbDeg` 40°).
- Treppe mit 6 Stufen zu 0,25 m (überwindbar durch Autostep).
- Mauer 2 m hoch (nicht überwindbar, Kamera-Test).
- Gang 1,2 m breit, 10 m lang, 2,5 m hoch.
- Vier Säulen (Radius 0,5 m).
- Eine Stufe 0,65 m hoch (über Sprung erreichbar, nicht über Autostep).

## 9. Abnahme

| Kriterium | Prüfung |
|---|---|
| Steuerung präzise | Figur erreicht Ziele in der Testwelt, Bewegung ohne Stocken (Tastatur, Gamepad) |
| Rampen und Treppen | Rampe und Treppe werden ohne Sprung begangen, Stufe 0,65 m nur per Sprung |
| Kamera schneidet keine Wände | Kamera wird vor der Mauer und in engen Gängen abgefangen |
| Sprungtiming | Coyote-Time und Sprungpuffer sind per Unit-Test geprüft |
| Technik | 60 FPS im Testbrowser (Ziel-Hardware-Messung folgt in Phase 4) |

**Stopp-Kriterium (aus PLAN.md):** Fühlt sich die Bewegung nach 3 Wochen schwammig an, folgt eine Controller-Parameter-Session, bevor Kampf beginnt.
