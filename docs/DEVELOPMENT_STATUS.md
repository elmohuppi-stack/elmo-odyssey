# Entwicklungsstand

Letzte Aktualisierung: 24.12.2026

## Aktuelle Phase
**Handy-Steuerung** (31.12.2026, auf Wunsch des Auftraggebers): `public/touch.js` blendet auf Touch-Geräten Stick, Umsehen per Wischen und Knöpfe ein und passt die Anzeige an. Offen: auf echten Handys spielen.

**Hügel zu Fuß begehbar** (24.12.2026, nach dem Urteil, die Stufen erschwerten das Gehen):
- Auf Hügeln liegt kein Feld mehr als 3 Platten (0,48 m) über einem Nachbarn (`kalos.json` → `terrain.maxRise`, `Terrain.limitRise`). Küste und Randberge bleiben Sperren.
- Figur und Wachen steigen 0,48 m ohne Sprung (`player.json` `stepHeight` 0,48, `stepMinWidth` 0,3; `stealth.json` `maxStepPlates` 3). Niedrige Sockel von einem Baustein sind damit auch begehbar.
- Folge: steile Gipfel sind niedriger (Aussichtshügel 25 → 19 m, Nordost-Hügel 34 → 27 m). Schrein-Platz auf 17,5 m gesetzt.
- Offen: vom Menschen spielen; einzelne gerade Anläufe auf Hügel enden noch an einem Hindernis (3 von 37 in der Messung, Ursache nicht geprüft).

**Waffen ziehen, griechischer Bart, Startbildschirm** (24.12.2026, auf Wunsch des Auftraggebers):
- `R` (Steuerkreuz oben) zieht oder verstaut Schwert und Schild; verstaut hängt das Schwert an der Hüfte, der Schild auf dem Rücken. Angriff oder Block ziehen sofort. Start verstaut; beim Klettern und Schwimmen sind die Hände frei.
- Bart kürzer, klein gelockt, schmaler Schnurrbart (`greek_beard` in `tools/blender/figure_head.py`); Wachen unverändert.
- Ein Menü für Start und Pause (Titel „Pelagos“): beim Laden über dem angehaltenen Spiel; fortsetzen, neues Spiel an einem Ort, Arena, Duell. Tasten-Hilfe und Menü zeigen dieselbe nach Themen gegliederte Liste. Automatischer Spielstand (BAU §9, Vorstufe): Standort, Blickrichtung, entdeckte Orte; Gegner und Zerbrochenes nicht. Arena und Duell speichern nicht, Aufrufe mit `?modus=`/`?ort=` auch nicht.
- Ziehen und Wegstecken mit `R` sind animiert (Arme als Schicht, Beine laufen weiter; Zeiten in `animations.json` → `weaponSwap`). Ein Angriff zieht weiter ohne Verzögerung.
- Rechte Hand gerade: Die Waffe sitzt jetzt quer in der Faust (`WEAPON_GRIP` in `FigureRig`), `motions.json` und `tools/retarget.js` sind angepasst. Gilt auch für die Wachen.
- Arme bei Sprung, Fall und Landung schwingen nach vorn und zur Seite statt nach hinten.
- Offen: `src/core/Game.ts` liegt leicht über der 400-Zeilen-Grenze; im Menü lässt sich mit dem Gamepad nur starten/schließen (Start-Taste), nicht auswählen.

**Phase 3 – KI & Stealth** (seit 24.12.2026, [specs/STEALTH.md](specs/STEALTH.md)): K1 (Wege, Patrouillen) ist auf `main`. **K2 (Sehen, Hören) und K3 (Schleichen, Verstecke)** sind umgesetzt und auf `main` (deployt automatisch). Als Nächstes spielen und entscheiden, ob das Schleichen Spaß macht; erst dann K4. Außerdem ist das Meeresrauschen auf Wunsch entfernt (der Wind bleibt).

**Gesicht der Spielfigur überarbeitet** (24.12.2026, nach dem Urteil „noch nicht so nett wie in der Vorlage“): rundere offene Augen mit feinem Lidstrich, gerade entspannte Brauen, rundere Nase, geschlossenes Lächeln, höher ansetzender Bart, kürzere untere Gesichtshälfte (`tools/blender/figure_head.py`). Auf `main` (deployt automatisch).

**Neue Spielfigur** (24.12.2026): in Blender modellierter Krieger mit Bart ersetzt die Klötzchenfigur des Spielers; auf `main` (deployt automatisch). Spezifikation: [specs/HERO_FIGURE.md](specs/HERO_FIGURE.md)

**Belebung der Insel** (24.12.2026, nach dem Urteil „platt und unbelebt“): Wiese, Himmel, Tiere, Rauch und Naturgeräusche sind umgesetzt und auf `main` (deployt automatisch). Spezifikation: [specs/LIVING_WORLD.md](specs/LIVING_WORLD.md)

Davor: **Phase 4 – Welt-Bausatz & Erkundung, Schritte W1 bis W4** (seit 24.12.2026, vor Phase 3 gezogen auf Wunsch des Auftraggebers). Der Kalos-Strand ist begehbar: `?modus=kalos` oder Pausenmenü. Am 24.12.2026 auf `main` übernommen (deployt automatisch); noch nicht von einem Menschen gespielt. Phase 3 ist noch nicht begonnen. Spezifikation: [specs/WORLD_KIT.md](specs/WORLD_KIT.md)

Davor: **Phase 2 – Kampf-Arena, Schritt 2a** (umgesetzt und committet; Playtest, Gruppenkampf und FPS-Messung auf Zielhardware offen – siehe unten). Spezifikation: [specs/COMBAT_ARENA.md](specs/COMBAT_ARENA.md)

Parallel: **Optik-Runde O1–O4** vorgezogen (Licht, Boden, Props, Figuren; committet, O5 HUD-Look offen). Spezifikation: [specs/ART_PASS.md](specs/ART_PASS.md)

**Duell-Probe „Kampf mit übertragenen Bewegungen“** (seit 24.12.2026 auf `main`) nach dem Urteil „zu statisch und eindimensional“. Spezifikation: [specs/COMBAT_MOVES.md](specs/COMBAT_MOVES.md). **Angenommen am 24.12.2026.**

Phase 0 und Phase 1 sind auf `origin/main` (Commits `71483aa`, `8d3b17e`).

## Live-Deploy
- Adresse: https://games.elmarhepp.de/games/pelagos/ (Typ B, Spiel unter dem Hub; Plattform-Anleitung: `platform/NEUE-APP-PUSH-DEPLOY.md`)
- Push auf `main` deployt automatisch (GitHub Actions → Server baut das Dockerfile). Slug `pelagos`, Container `pelagos-web`.
- `vite.config.ts`: `base: './'`, damit die Seite unter dem Unterpfad lädt.
- Keine Tests in der Pipeline: `npm run lint` und `npm test` vor jedem Push selbst laufen lassen.
- Hub-Karte im Repo `games` eingetragen (Commit `91c563c`), Startseite zeigt Pelagos.
- Offen: lokaler Container-Build nicht geprüft (Docker-Daemon lief nicht); der Server-Build ist mit dem ersten Deploy grün.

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

### Phase 2 – Kampf-Arena, Schritt 2a (Spezifikation: [specs/COMBAT_ARENA.md](specs/COMBAT_ARENA.md))
- [x] Daten mit Zod-Schemas: `attacks.json` (3er-Kombo, schwerer Angriff, zwei Gegnerangriffe), `combat.json` (Spielerwerte, Ausweichen, Parade, Block), `enemies.json` (Soldat, Schwerer Kämpfer, Umgehung), `arena.json` (Wände, Spawn-Ring, 5 Wellen); Referenzprüfung beim Laden (`data/combatData.ts`)
- [x] Reine Logik mit Tests: Angriffs-Timeline, Kombo, Ausweichen (I-Frames, perfektes Fenster), Parade, Block, Auflösung (`combat/DamageResolver.ts`), Haltung und Leben, Adrenalin, Kapselabstand, Director-Tokens, Wellen, Zeiteffekte, Gegner-Zustände
- [x] Spielerkampf (`combat/PlayerCombat.ts`), Kampfsystem mit Gegnern, Wellen, Lock-on und Trefferprüfung mit Wandcheck per Raycast (`combat/CombatSystem.ts`), Kampf-Fassade `combat/Battle.ts`
- [x] Gegner (`enemy/Enemy.ts`, `enemy/EnemyBrain.ts`): Telegrafie (weiß = parierbar, rot = nur Ausweichen), Konter-Fenster nach Parade, Umgehung bei Hindernissen
- [x] Trefferrückmeldung: Trefferstopp, Zeitlupe bei perfektem Ausweichen, Kamera-Wackeln, Rückstoß, Gegnerblitz
- [x] HUD v1 (`ui/Hud.ts`): Leben, Haltung, Adrenalin, Welle, Gegnerleisten, Meldungen („Gefallen“ / „Sieg“)
- [x] Eingabe auf Tastatur, Maus und Gamepad (`data/controls.json`)
- [x] Tests: 138 Unit-Tests grün (`npm test`), `npm run lint` grün, `npm run build` läuft durch
- [x] Browser-Prüfung: Treffer beider Seiten, Parade mit Adrenalin-Gewinn, Ausweichen, Gegnerschaden, Tod mit „Gefallen“, Neustart (R), keine neuen Konsolenfehler

### Optik-Runde O1 + O4 (vorgezogen, Spezifikation: [specs/ART_PASS.md](specs/ART_PASS.md))
- [x] `src/data/look.json` mit Zod-Schema (`data/lookSchemas.ts`): Renderer, Himmel, Dunst, Licht, Figuren-Outfits; Referenzprüfung „jeder Gegnertyp hat ein Outfit“
- [x] O1: ACES-Tonemapping, warme Sonne, helleres Himmels-/Bodenlicht, Himmelskuppel mit Farbverlauf, Dunst (`rendering/Lighting.ts`); Arena-Mauern in Sandstein (`arena.json`)
- [x] O4: Griechische Krieger im Spielzeug-Look: Hoplitenhelm mit Kamm (längs/quer/ohne), Wangenklappen, Nasenschiene, Brustpanzer mit Streifenrock, Umhang, Beinschienen, Speer/Schwert/Keule, Rundschild mit eigenem Sonnen-Emblem (`figure/EquipmentVisuals.ts`, `figure/PartBuilder.ts`)
- [x] Spieler: Bronze, rote Tunika und Umhang, Speer. Soldat: Eisen, Blau, Kamm quer, Schwert und Schild. Schwerer Kämpfer: 1,2-fach, dunkles Eisen, Oliv, Bart, Keule
- [x] Telegrafie leuchtet jetzt auf der ganzen Figur (Kunststoff und Metall), gut sichtbar
- [x] Draw Calls: Teile werden pro Gelenk zu je einem Mesh pro Oberfläche zusammengefasst (Vertexfarben). Welle 1: 386 → **118** Draw Calls
- [x] `tint` aus `enemies.json` und `rendering.background` aus `config.json` entfernt (jetzt in `look.json`)
- [x] 143 Unit-Tests grün (5 neue für `look.json`), `npm run lint` grün, `npm run build` läuft, im Browser geprüft (Welle 1, Telegrafie weiß, Schwerer Kämpfer per Probe-Outfit), keine Konsolenfehler
- [x] O2: Bodenkacheln als ein `InstancedMesh` (`rendering/BrickInstancer.ts`), Zonen Sand (Kampffläche) → Steinplatten (Rand) → Gras (außerhalb der Mauern), Fugen über den Boden-Quader, Grasbüschel je Zone, Meer rund um die Insel
- [x] O3: Props ohne Kollision (`rendering/PropView.ts`, `rendering/PropShapes.ts`): Amphoren und abgebrochene Säulen im Band an den Mauern (≥ 18,6 m), Säulen, Olivenbäume, Zypressen und Büsche außerhalb; ein `InstancedMesh` je Regel
- [x] Verteilung rein und deterministisch (`core/Random.ts`, `rendering/GroundLayout.ts`), 11 neue Tests; Testwelt-Farben wärmer; Kamera-Startneigung 15° → 18°
- [x] Draw Calls Welle 1: 133 mit Boden und Props (Budget < 300), ca. 200 000 Dreiecke. 154 Tests grün, Lint und Build grün, keine Konsolenfehler
- [ ] O5 HUD-Look offen. FPS auf Zielhardware messen (im ausgeblendeten Testbrowser nicht aussagekräftig)

### Abnahme Phase 2 (aus [PLAN.md](PLAN.md) und Spezifikation §1)

| Kriterium | Stand |
|---|---|
| Parieren fair (5 Tester) | Timing (Fenster 0,18 s) gegen die Daten geprüft. Urteil von 5 Testern **ausstehend** |
| Ausweichen: rote Angriffe vermeidbar | I-Frames und Fenster durch Tests abgedeckt. Gegen rote Angriffe im Spiel **nicht gezielt gespielt** |
| Gruppe: 4 Gegner schwer, aber gewinnbar | Wellen 4 und 5 enthalten einen Schweren Kämpfer. **Nicht gespielt** |
| Gefühl: 3 von 5 wollen eine zweite Runde | **Playtest ausstehend** |
| Technik: 60 FPS mit 8 Gegnern | **Nicht gemessen** |
| Technik: keine Treffer durch Wände | Raycast-Wandcheck implementiert. Im Browser nur stichprobenartig, **nicht gezielt** geprüft |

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
| Ducken | C | B |
| Debug-Overlay | F1 | – |
| Pause / Einzelschritt | P / O | – |

Neustart nur noch über den Knopf im Menü (Esc); die Taste R ist entfernt, weil sie versehentlich ausgelöst wurde.
| Leichter Angriff (Kombo, 3 Schläge) | Linke Maustaste oder F | RT |
| Schwerer Angriff | Linke Maustaste oder F halten, G | RB |
| Ausweichen | Leertaste, wenn ein Gegner nah ist | X |
| Parade (kurz tippen) / Block (halten) | Q oder rechte Maustaste | LB |
| Tasten-Hilfe ein/aus | H | – |
| Menü | Esc | Start |
| Benutzen (Umschauen, Grotte) | E | Y |
| Karte | M | Zurück |
| Klettern (an Griffsteinen) | Leertaste | A |

Hinweis: Der Mauszeiger wird beim Klick aufs Spiel gesperrt. Esc gibt ihn wieder frei.

### Kampf-Feinschliff (Runde nach Playtest-Eindruck)
- [x] Pausen- und Hilfemenü über Esc bzw. Gamepad-Start: alle Tasten, Weiter, Neustart; Startnotiz mit den Basistasten (`ui/PauseMenu.ts`, `controls.json` → `menuHintSeconds`)
- [x] Pausenmenü neu gegliedert: Reiter „Menü“ (Weiter, Neustart) und „Steuerung“ (Tasten in Gruppen Bewegen / Kampf / System); Knopf „Spieleübersicht“ im Kopf, öffnet im gleichen Tab (`https://games.elmarhepp.de/`). Im Browser geprüft, `npm run lint` und `npm test` grün
- [x] Rückmeldung 24.12.2026 (Playtest-Eindruck): Beine als Zylinder mit Knie- und Wadenkugel statt Quader, Beinschienen rund (`figure/FigureRig.ts`, `figure/EquipmentVisuals.ts`). Meldungen „Parade“ und „Geblockt“ in der Mitte, 0,7 s (`combat/Battle.ts`), damit sichtbar ist, ob die Abwehr gewirkt hat
- [x] Block und Parade geprüft (Browser, Konsolenausgabe der Auflösung): Halten von Q ergibt „blocked“ (30 % Schaden, −15 Haltung). Kurzer Tipp auf Q ergibt „parried“, wenn er höchstens 0,18 s vor dem Treffer liegt. Offen: Ob das Fenster von 0,18 s für Spieler fair genug ist, entscheidet der Playtest (Werte in `combat.json` → `parry.window`)
- [x] Spieler trägt jetzt ein Schwert statt Speer (`look.json`). Lauf-Arm mit fester Haltung (walk, run, sprint)
- [x] Angriffs-Clips: `slashR` und `slashL` für die Schläge 1 und 2 (Schwerthiebe mit Oberkörper-Drehung), `thrust` für Schlag 3, `heavy` mit Ausholen über Kopf
- [x] Tastatur für Angriffe: **F** leicht, **G** schwer (zusätzlich zu Maus und Gamepad)
- [x] Ausweichen als Rollen-Pose (Oberkörper vor, Beine angezogen, kurz tiefer)
- [x] Zeitlupen-Darstellung nach perfektem Ausweichen (entsättigtes Bild, dunkler Rand, nur Darstellung)
- [ ] Adrenalin-Fähigkeiten (Stierstoß, Wirbel der Winde) – Phase 2b laut Spezifikation §2
- [ ] Kampf-Manöver, Finisher, Kill-Cam – nach `docs/IDEAS.md` verschoben
- [ ] Animation im Spiel geprüft: Browser-Pane war während der Umsetzung versteckt, daher keine Sichtprüfung der neuen Posen. Bitte im Fenster ansehen.

### Kampfanimation (geplant, 20.12.2026)
- [x] Analyse: Gegner haben keine Trefferreaktion (nur weißer Blitz, `hurt`-Clip ungenutzt), Tod ist ein Frame-Kippen, Spielertod nicht dargestellt, Rig mit 6 Gelenken ohne Beckenrotation und Root-Versatz, nur lineare Überblendung
- [x] Spezifikation [specs/COMBAT_ANIMATION.md](specs/COMBAT_ANIMATION.md) mit fünf Stufen (S1 Rig, S2 Reaktionen, S3 Tod und Zerfall, S4 Angriffe und Effekte, S5 Feinschliff), Vorbild: Prinzipien der LEGO-Spiele aus Standbildern des Auftraggebers
- [x] BAU §7.1 und §3 ergänzt (Schnittstellen der geplanten Teile), `IDEAS.md` um Kampfzähler, Einsammel-Münzen und Sound erweitert
- [x] S1 Teil 1 (Code, lokal, nicht committet): Pose um `hipsRot` (Becken-Neigung) und `root` (Versatz) erweitert, Easing pro Keyframe (`animation/Easing.ts`), Rig wendet beides an. Alle Felder sind standardmäßig 0 bzw. `linear`, bestehende Clips unverändert. 165 Tests grün, Lint grün, Spiel lädt ohne Konsolenfehler
- [x] S1 Teil 2: Animations-Betrachter im Debug-Overlay, Ellbogen und Knie (E5). Additive Federschicht ist über `HitReaction` umgesetzt
- [x] S1 Teil 1: Pose um `hipsRot` und `root`, Easing pro Keyframe (`animation/Easing.ts`), Rig wendet beides an
- [x] S2 Trefferreaktionen: Gegner spielen `hitLight`/`hitHeavy` (`reaction` in `attacks.json`), `stagger` und Niederschlag `knockdown` mit Aufstehen `getUp`. Richtung der Treffer über Feder (`animation/HitReaction.ts`, Daten in `animations.json`, `hitReaction`)
- [x] Symbole über dem Gegner: „!“ in der Telegrafie, „?“ im Konter-Fenster (`figure/StatusMarker.ts`)
- [x] Weiß-Blitz der Gegner auf 0,034 s gekürzt (zwei Simulationsschritte), Wert in `combat.json`
- [x] S3 Gegner-Zerfall: Gelenkteile fliegen einzeln los, prallen ab, schrumpfen (`rendering/FigureShatter.ts`, Daten `shatter`). Waffe und Schild fliegen mit ihrem Arm mit (Näherung zu E6)
- [x] S3 Spieler: Zusammenbruch über Clip `knockdown` bei Zustand „dead“. Keine Kamerafahrt und keine Zeitlupe (offen)
- [x] S4 Trefferfunken und Ringwelle am Trefferpunkt (`rendering/HitEffects.ts`, Werte in `combat.json`)
- [x] S4 Ausholen, Schlag und Nachschwung: Angriffs-Clips nutzen `easeInOut`, `easeOut` und `overshoot`
- [x] Animations-Betrachter im Debug-Overlay (F1, Ordner „Animation“): Clip am Spieler wählen, Tempo einstellen, Pause stoppt die Vorschau. Im Browser nur die Anzeige geprüft, nicht die Auswahl
- [x] Schildaufprall bei Treffer, Block und Parade: Stoß der Spielerfigur in Richtung des Angreifers und Funken am Schild (`Battle.onPlayerDefended`)
- [x] Ausweichen: Die Figur neigt sich in Ausweichrichtung (Auslenkung aus `playerOffsets`, ohne Rückstoß)
- [x] Waffen-Schweiflinie der Spielerwaffe während des Trefferfensters (`rendering/WeaponTrail.ts`)
- [x] Umhang-Nachschwingen (S5): Umhang hängt an eigener Gruppe am Schulteransatz, gedämpfte Feder folgt der Oberkörperbewegung (`animation/CapeSway.ts`, Werte in `look.json` → `figures.secondary`). Tests grün, im Spiel nicht gesehen
- [x] Rote Kontur angreifender Gegner (S5): Hülle je Teil, nur während der Telegrafie und des Angriffs sichtbar (`FigureRig.setOutline`). Farbe und Stärke in `look.json`. Im Spiel nicht gesehen. `IDEAS.md` bleibt unverändert, weil die Kontur im Spec-Umfang liegt
- [x] Ellbogen, Handgelenk und Knie (E5): Rig-Gelenke in `FigureRig`, Felder im Pose-Schema, Clips setzen Knie und Ellbogen. Im Browser über den Animations-Betrachter (slashR) geprüft, Gesamtwirkung im Kampf noch nicht gespielt
- [ ] Nicht geprüft im Spiel: Zerfall, Niederschlag, Funken, Schildaufprall, Schweiflinie, Clip-Auswahl im Debug-Overlay (Auftraggeber testet)

### Duell-Probe: neue Kampfbewegungen (24.12.2026, Spezifikation: [specs/COMBAT_MOVES.md](specs/COMBAT_MOVES.md))
- [x] 34 Bewegungen aus zwei CC0-Paketen auf unsere Figur übertragen (`tools/bakeMotions.js` → `data/motions.json`, Quellen in [ASSETS_LICENSES.md](ASSETS_LICENSES.md)). Keine GLB-Dateien und keine neuen Abhängigkeiten im Spiel
- [x] Figur sportlicher: längere Beine, kleinerer Kopf, Fußgelenke (`look.json` → `figures.proportions`). Nach einer Änderung daran `npm run bake:motions` neu ausführen, ein Test erinnert daran
- [x] Spieler: 12 Angriffe, die Situation wählt den passenden (`combat/MoveSelector.ts`, Regeln in `combat.json` → `moves`). Schritt zum Ziel, Tasten-Vormerkung, Ausweichen in vier Richtungen, Kampfstellung mit Blick zum Gegner
- [x] Gegner: mehrere Angriffe mit Folgeschlag, Umkreisen, Finten, Blocken, Niederschlag und Aufstehen; neuer Gegner „Hauptmann“ (`captain`)
- [x] Kamera hält den Gegner schräg neben der Figur und fährt beim Finisher heran (`camera.json` → `combatFollow`)
- [x] Klingen-Schweif als Band statt Linie, weicherer Trefferblitz
- [x] Modus „Duell“: `?modus=duell` oder Knopf im Pausenmenü. Freie Fläche, drei Gegner nacheinander
- [x] Tasten-Hilfe oben rechts, Taste **H** oder Klick (`ui/KeyHelp.ts`, `controls.json` → `help`)
- [x] Fehler behoben: Die Umhang-Feder schaukelte sich bei langen Bildern unbegrenzt auf (`animation/CapeSway.ts`, mit Test)
- [x] Geprüft: Bildreihen aller Angriffe im Browser, automatische Durchläufe in Duell und Arena, Draw Calls höchstens 282 (Arena) bzw. 193 (Duell). Trümmer und sehr kleine Teile werfen dafür keinen Schatten mehr
- [ ] Offen: Spielgefühl und Schwierigkeit (Mensch), flüssige Bildrate auf Zielhardware, Gamepad

### Phase 4, Schritt W1: Welt-Bausatz und Kalos-Strand (Spezifikation: [specs/WORLD_KIT.md](specs/WORLD_KIT.md))
- [x] Gelände 384 × 384 m aus Daten: Küste, Hügel mit Felsabsätzen, Wege, Plätze, Randklippen (`world/Terrain.ts`, `data/kalos.json`)
- [x] Baustein-Set mit 12 Typen und 14 Bauplänen (`data/bricks.json`, `data/structures.json`, `world/StructureBuilder.ts`)
- [x] Orte: Strand mit Wrack, Fischerdorf, Steg, Olivenhof, Aussichtshügel, Wachposten mit begehbarem Turm, Tempelruine
- [x] Chunks von 64 m für Kollision, Nah-Details und Ausstattung; fernes Gelände bleibt sichtbar
- [x] Wasser mit Tiefenfarbe, neue Props (Fels, Kiste, Schirmkiefer, Blumen), Schatten folgt der Figur
- [x] Gegner-Posten: 7 Gegner an 3 Orten, erscheinen beim Näherkommen (`world/EnemyPosts.ts`)
- [x] Eigene Stufenhilfe in `physics/CharacterBody.ts`: Rapiers Autostep blieb bei Stufen ab 0,25 m in 10 bis 15 % der gemessenen Treppenläufe hängen. Gilt auch für Arena und Gegner
- [x] Stufen gleiten in Figur und Kamera (`camera/StepSmoother.ts`)
- [x] Tests: Jeder Ort ist erreichbar, Bauwerke stehen eben, die echte Figur läuft alle Wege in der echten Physik hin und zurück. 244 Tests grün, Lint und Build grün
- [x] Im Browser geprüft: alle Orte als Bild, Lauf vom Strand ins Land, Kampf im Wachposten mit Tod und Neustart, Arena und Duell starten weiter. Strand: 117 Draw Calls, 0,94 Mio Dreiecke
- [ ] Offen: 60 FPS auf Zielhardware (der Testbrowser drosselt; die Rechenzeit je Bild lag nicht über der Arena), Spielgefühl beim Erkunden (Mensch), Gamepad

### Ton: Kampfgeräusche und Musik (BAU §14)
- [x] Schwung, Ausweichen, Treffer, Treffer auf Körper, Schild-Klang, Parade, Holz getroffen, Holz zerbrochen, Gegner fällt. Alles mit Web Audio aus `data/audio.json`, keine Audiodateien
- [x] Einfache Hintergrundmusik aus `audio.json`, läuft ab dem ersten Klick oder Tastendruck
- [x] Pausenmenü, Reiter „Ton“: jede Gruppe und die Musik einzeln an- und abschaltbar, gespeichert im LocalStorage (`pelagos.sound`)
- [x] Tests: Einstellungen laden, speichern und mit kaputten Daten umgehen; Browser: Schwung spielt (Oszillatoren und Rauschquelle werden erzeugt), keine Fehler
- [ ] Offen: Klang am Gerät gehört, Lautstärken abgestimmt, Gegner-Schwünge sind noch stumm, Musik ist nur eine Probe, Gamepad

Zum Testen startet `?modus=kalos&ort=…` an einem Ort: `beach`, `village`, `dock`, `farm`, `viewpoint`, `fort`, `temple`, `grotto`.

### Phase 4, Schritte W2 bis W4: Erkunden, Wasser, Zerstörbares ([specs/WORLD_KIT.md](specs/WORLD_KIT.md) §9 bis §11)
- [x] W2: Klettern an Griffsteinen (Wachposten-Rückwand, Steg, neuer Aussichtsturm), Aussichtspunkt mit Kamerafahrt, Karte (M), Kompass, Ortsnamen, Schnellreise zu besuchten Orten
- [x] W3: Schwimmen, Felseninsel vor der Küste, Meeresgrotte mit eigenem Licht und großer Kammer samt Steinrund als Platz für einen Mini-Boss (den Gegner gibt es noch nicht)
- [x] W4: 12 Amphoren, 12 Kisten und 2 Tore zerfallen in Steine; die Tore schließen die Durchgänge des Wachpostens (`data/breakables.json`)
- [x] Neue Tasten: X benutzen (Gamepad Y), M Karte (Gamepad Zurück)
- [x] `core/Game.ts` aufgeteilt: Aufbau der Systeme in `core/createParts.ts`, Kameraführung in `camera/CameraRig.ts`
- [x] 264 Tests grün, Lint und Build grün. Prettier meldet nur Dateien, die es schon vorher gemeldet hat (Dokumente, Workflow, Compose), und die neue `WORLD_KIT.md`
- [x] Im Browser geprüft: Turm hochklettern, Kamerafahrt, Karte mit Schnellreise, Schwimmen zur Felseninsel, Grotte betreten und durchlaufen, Kisten zerschlagen samt Trümmern; Arena und Duell starten ohne Konsolenfehler
- [ ] Nur durch Tests geprüft, nicht im Browser durchgespielt: Tor zerschlagen (die Wachen waren schneller), Klettern am Steg und an der Rückwand
- [ ] Offen: 60 FPS auf Zielhardware, Gamepad, Spielgefühl (Mensch)

### Belebung der Insel ([specs/LIVING_WORLD.md](specs/LIVING_WORLD.md))
- [x] Wiese: dichtes Gras in Bodenfarbe, Blumennester, Kiesel, Wind in Gras, Büschen und Bäumen; Bodenflecken statt Schachbrett, flache Fugen, weich beleuchtete kleine Stufen (`data/scenery.json`)
- [x] Himmel und Licht: Wolken, Sonnenschein, ferne Inseln (auch in Arena und Duell); auf Kalos tiefere, wärmere Sonne
- [x] Möwen, Vogelschwarm, Schmetterlinge, Schornsteine mit Rauch an Häusern und Hütten, Wind und Brandung (Menü „Ton“: „Wind und Meer“)
- [x] 273 Tests, Lint und Build grün. Die Begehungstests schlugen einmal fehl, während das Spiel parallel im Testbrowser lief; danach zweimal vollständig grün
- [x] Im Browser: Strand, Dorf, Steg, Olivenhof, Tempel, Grotte, Arena; höchstens 236 Draw Calls und 1,22 Mio Dreiecke, keine Konsolenfehler
- [ ] Offen: 60 FPS auf Zielhardware (der Testbrowser drosselt), Klang am Gerät gehört, Wirkung beim Spielen (Mensch)
- [ ] Später (IDEAS): Dorfbewohner, Tiere am Boden, Dorfinventar

### Spielfigur ([specs/HERO_FIGURE.md](specs/HERO_FIGURE.md))
- [x] Modell aus `tools/blender/` → `src/assets/hero.glb` (26 600 Dreiecke, 600 KB, selbst erstellt; `GLTFLoader` aus Three.js, keine neue Abhängigkeit)
- [x] 273 Tests, Lint und Build grün; Posen (Lauf, Sprung, Angriff, Ausweichen, Liegen) und Arena im Browser angesehen, keine Konsolenfehler
- [ ] Offen: Wirkung beim Spielen (Mensch); Gegner sind noch Klötzchenfiguren; Schwert und Schild passen stilistisch noch nicht; Helm und Umhang fehlen

### Phase 3, Schritt K1: Wegfindung und Patrouillen
- [x] Eigenes Raster mit 0,8 m Knotenabstand und A* (`src/ai/`, keine neue Abhängigkeit); Tore, Kisten und Amphoren sperren, bis sie zerbrochen sind
- [x] Gegner auf der Insel gehen um Mauern statt geradeaus; zwei Wachen am Wachposten drehen Runden (`kalos.json` → `patrol`), alle anderen schauen sich am Posten um
- [x] F1 → „KI-Wege“ zeigt die Wege. `enemy/Enemy.ts` aufgeteilt (`EnemyMovement`, `EnemyRoute`, `enemyTypes`)
- [x] 285 Tests grün, darunter beide Runden und eine Verfolgung um die Mauer in der echten Physik; Lint grün. Im Browser: Wachen gehen und verfolgen, keine Konsolenfehler
- [ ] Offen: Erkennung ist noch die alte (14 m, auch durch Wände) bis K2; Spielgefühl (Mensch). Am Wachposten mit F1-Anzeige 301 Draw Calls (Budget < 300), Vergleich ohne K1 nicht gemessen

### Phase 3, Schritte K2 und K3
- [x] K2: Sicht (Kegel, Sichtlinie, Entfernung), Gehör, Zustände patrol → suspicious → search → return und alert → combat; Ruf alarmiert Wachen im Umkreis. Verdachtsbogen mit „?“ und „!“, Randpfeile, F1 → „KI-Anzeige“ (Kegel, Geräusche, Wege, Zustände). Werte in `data/stealth.json`
- [x] Ahnungslose Wachen zeigen keine Leisten und zwingen weder Kampfstellung noch Kamera
- [x] K3: Schleichen mit eigener Gangart (lautlos, halbe Sichtweite), 5 Verstecke am Wachposten (Gras, Heu), Hinweis „Verborgen“
- [x] Brandungsgeräusch entfernt, Menü „Ton“ zeigt „Wind“
- [x] 298 Tests und Lint grün. Im Browser: 20 s unentdeckt im Gras trotz Patrouille, nach dem Aufstehen schöpfen zwei Wachen Verdacht, Kampf und Suche, keine Konsolenfehler; 292 Draw Calls am Wachposten (Budget < 300, mit F1-KI-Anzeige mehr)
- [ ] Offen: Spielgefühl und Werte (Mensch). Nicht im Browser gezielt geprüft: Ruf an andere, Rückkehr zum Posten, Pfeil hinter der Kamera
- [ ] `Enemy.ts` (413 Zeilen) und `CombatSystem.ts` (rund 400) sind an der Grenze; vor K4 aufteilen

### Rückmeldung zum Spieltest (24.12.2026)
- [x] Sofort angegriffen: `?ort=fort` setzte mitten zwischen die Wachen. Ankunft (auch Schnellreise) liegt jetzt vor dem Haupttor (`places[].start`)
- [x] Gras am Haupttor lag am Patrouillenweg, verschoben; Test hält Verstecke abseits der Wege. Auf `main`
- [x] C/Strg schaltet Schleichen ein und aus; Springen und Sprinten richten auf
- [x] Handgesetzte Clips (Schleichen, Ducken, Sprint, Sprung, Fall, Landen, Klettern, Schwimmen) hatten vertauschte Gelenk-Vorzeichen (Rücklage, Knie nach vorn); korrigiert, Test dazu. Auf `main`
- [ ] Ob Laufen und Schleichen jetzt gut aussehen, muss gespielt werden; sonst Bewegungen aus der Universal Animation Library (CC0)
- [x] Wachen (Soldat, Hauptmann, Schwerer) aus der Spielfigur abgeleitet (`tools/blender/`, `FIGUR=…`), je rund 330 KB, Werte in `look.json`. 296 Draw Calls am Wachposten. Selbst modelliert, keine fremden Assets. Auf `main`

## Offene Entscheidungen
- [x] E1 Klötzchen-Look bestätigen: ja, griechische Krieger im Spielzeug-Look mit Gesichtern und Ausrüstung (19.12.2026, [specs/ART_PASS.md](specs/ART_PASS.md))
- [ ] E2 Endgültiger Titel (bis Release)
- [ ] E3 Gamepad ab MVP (Empfehlung: ja) – angebunden, noch nicht am Gerät geprüft
- [ ] E4 Sprachen DE + EN von Anfang an
- [ ] E5 bis E7 Kampfanimation (siehe [specs/COMBAT_ANIMATION.md](specs/COMBAT_ANIMATION.md) §7)

## Nächste Aufgaben
- [ ] Kalos-Strand spielen (`?modus=kalos`): Größe, Wege, Dichte, Klettern, Schwimmen, Grotte, Tore, Bildrate
- [x] W1 bis W4 committet und nach `main` gepusht (24.12.2026)
- [ ] Phase 3: K2 und K3 spielen und entscheiden; danach K4 bis K6
- [ ] Phase 2 abnehmen: Playtest mit 5 Testern (Parieren, Ausweichen, Gruppe, Gefühl), 60 FPS mit 8 Gegnern messen
- [ ] Phase 2 committen und pushen (auf Wunsch)
- [ ] Optik-Runde: FPS vorher/nachher auf Zielhardware notieren, optional O5 HUD-Look; siehe [specs/ART_PASS.md](specs/ART_PASS.md)
- [ ] Phase 2b (später, Spezifikation §2): Bogenschütze, Stierstoß, Sound und Funken, Zielwechsel per Stick, aufgeladener Angriff
- [ ] Phase 1 abnehmen: Gamepad am Gerät testen, Hügel und enge Gänge prüfen, Spielgefühl (Playtest, 15 min)
- [ ] Commit und Push des Phase-1-Stands (auf Wunsch)

## Bekannte Probleme und Vereinfachungen
- **Insel:** Entdeckte Orte und Zerbrochenes gelten nur bis zum Neuladen (Speichern folgt später). Beim Schwimmen gibt es weder Sprung noch Kampf, getaucht wird nicht. Gegner klettern und schwimmen nicht. Leben heilt nur beim Neustart, Lagerfeuer fehlen noch. Häuser sind nicht betretbar. Gegner auf der Insel laufen ohne Wegfindung und können an Mauern hängen bleiben (Phase 3).
- **Gegner** laufen ohne Wegfindung direkt auf den Spieler zu. Bei Hindernissen weichen sie kurz seitlich aus (`steering` in `enemies.json`). Ein Gegner hinter einer Wand kann dort hängen bleiben, bis Phase 3 (Navmesh) kommt.
- **Ton** ist synthetisch und noch nicht am Gerät abgenommen. Gegner-Schwünge und Schritte sind stumm.
- **Gegner** kollidieren nicht miteinander (Spezifikation §15).
- **Erkennung** nur per Distanz (14 m), nicht durch Wände (Spezifikation §15).
- **Kein Sound, keine Funken.** Treffer zeigen sich nur durch Blitz, Trefferstopp und Kamera-Wackeln.
- **Spawn-Ring** liegt um den Startpunkt des Spielers (Radius 11 m). Frühere Version war um die Arenamitte gelegt; dort starteten Gegner außerhalb der Erkennung.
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

Phase 1, Phase 2 und Phase 4 (W1 bis W4) haben keine neuen Abhängigkeiten eingeführt.

Noch nicht eingeführt (bewusst): `recast-navigation-js` (Phase 3), `howler` (Audio), `idb` (Speichern), `@playwright/test` (E2E-Smoke-Test).
