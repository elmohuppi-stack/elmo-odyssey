# Bau: Technische Architektur und Bauanleitung

Stand 19.12.2026 · Gilt verbindlich für alle Beiträge (Mensch und KI). Änderungen an diesem Dokument zuerst, dann am Code.

---

## 1. Technologie

| Baustein | Wahl | Zweck |
|---|---|---|
| Rendering | **Three.js** (WebGL2) | 3D-Welt |
| Sprache | **TypeScript** (`strict: true`) | Gesamte Logik |
| Build | **Vite** | Dev-Server, Build, Asset-Handling |
| Physik | **Rapier** (`@dimforge/rapier3d-compat`, WASM) | Kollision, Character Controller, Raycasts, Trümmer |
| Navigation | **eigenes Raster mit A\*** (`src/ai/`, keine Abhängigkeit) | Pfadsuche für Gegner |
| Daten | JSON + **Zod** | Waffen, Gegner, Fähigkeiten, Quests, Beute – validiert beim Laden |
| Audio | **Howler.js** (oder WebAudio direkt) | Sound, Musik, 3D-Positionierung |
| UI | HTML/CSS + kleine TS-Komponenten (kein Framework im MVP) | HUD, Menüs |
| Speicher | **IndexedDB** (via `idb`) | Spielstände; LocalStorage nur Einstellungen |
| Debug | **lil-gui**, **stats.js** | Parameter, Overlay |
| Tests | **Vitest** (Logik), **Playwright** (Smoke-Test im Browser) | |
| Assets | Welt als Daten (§8.2); **Blender** → glTF/GLB nur für Einzelstücke | Pipeline |

Bewusst **nicht**: Game-Engine-Frameworks, vollständiges ECS-Framework, React im MVP, WebGPU als Pflicht. Neue Abhängigkeiten nur mit Begründung in `DEVELOPMENT_STATUS.md`.

---

## 2. Architekturprinzipien

1. **Simulation und Darstellung trennen.** Spiellogik arbeitet mit Daten (Position, Zustand, Zeit), Three.js-Objekte sind nur deren Abbild.
2. **Fester Takt.** Simulation 60 Hz, Rendering so schnell wie möglich mit Interpolation.
3. **Systeme statt Gott-Klassen.** Jedes System hat eine klar definierte Schnittstelle und kommuniziert über EventBus oder explizite Abfragen.
4. **Daten statt Konstanten.** Keine Spielwerte (Schaden, Zeiten, Reichweiten) im Code – alles in `src/data`.
5. **UI liest nur.** UI abonniert Events/Zustand und sendet Befehle; sie verändert nie direkt Spielobjekte.
6. **Deterministisch testbar.** Kampf, KI-Entscheidungen, Inventar, Quests laufen ohne Three.js in Unit-Tests.

---

## 3. Projektstruktur

```
elmo-odyssey/
├── CLAUDE.md                  # Regeln für KI-Assistenten
├── README.md
├── docs/
│   ├── VISION.md  GAME_DESIGN.md  PLAN.md  BAU.md  REVIEW.md
│   ├── DEVELOPMENT_STATUS.md  IDEAS.md  ASSETS_LICENSES.md
│   └── specs/                 # Eine Spezifikation pro System
│       ├── PLAYER_CONTROLLER.md  COMBAT_SYSTEM.md  ENEMY_AI.md
│       ├── STEALTH.md  WORLD_STREAMING.md  QUEST_SYSTEM.md  SAVE_SYSTEM.md
├── public/
│   └── assets/
│       ├── bricks/            # Baustein-Set (GLB)
│       ├── figures/           # Figurteile, Helme, Waffen
│       ├── worlds/<insel>/    # Level-GLB + Marker
│       ├── audio/  ui/
├── tools/                     # Asset-Pipeline-Skripte (glTF-Transform), Level-Validator
├── src/
│   ├── main.ts
│   ├── core/          Game.ts  createParts.ts  Exploration.ts  GameLoop.ts  EventBus.ts  Time.ts  Random.ts
│   ├── input/         InputManager.ts  ActionMap.ts  GamepadSource.ts
│   ├── ui/            Hud.ts  ExploreHud.ts  MapScreen.ts  styles/hud.css                   (DOM-HUD, liest nur Zustand)
│   ├── rendering/     Renderer.ts  WorldView.ts  SceneManager.ts  Lighting.ts (Licht, Himmelskuppel, Dunst)
│   │                  AssetManager.ts  BrickInstancer.ts  Effects.ts
│   │                  GroundLayout.ts (rein, ohne Three.js: Kachelzonen, Streuung per Seed; getestet)
│   │                  BrickInstancer.ts (Bodenkacheln, Fugen, Grasbüschel, Meer als Instanzen)
│   │                  PropView.ts  PropShapes.ts (Deko-Props ohne Kollision: Formen und Instanzen)
│   │                  GroundColor.ts  MeadowLayout.ts  Meadow.ts  Wind.ts  Wildlife.ts  SkyDome.ts (§8.6)
│   │                  IslandView.ts  TerrainMesh.ts  BrickShapes.ts  InstancePool.ts  Water.ts (Insel, siehe §8)
                  FigureShatter.ts  HitEffects.ts (geplant, siehe §7.1: Zerfall, Splitter, Ringwelle, Symbole)
│   ├── physics/       PhysicsWorld.ts  CharacterBody.ts  CameraCollision.ts  Debris.ts
│   ├── camera/        CameraRig.ts  Flight.ts  OrbitCamera.ts  CameraModes.ts  CameraShake.ts  StepSmoother.ts
│   ├── animation/     ClipSampler.ts  Animator.ts  HitReaction.ts (geplant, siehe §7.1)
│   ├── figure/        FigureRig.ts  PoseLibrary.ts  EquipmentVisuals.ts  PartBuilder.ts
│   │                  (FigureRig: Körper und Gelenke; EquipmentVisuals: Helm, Kamm, Rüstung, Umhang,
│   │                   Waffe, Schild, Bart; PartBuilder: Meshes bauen, Geometrie/Material freigeben)
│   ├── player/        Player.ts  LocomotionState.ts  Locomotion.ts  JumpBuffer.ts  MoveIntent.ts  Climb.ts
│   ├── combat/        Battle.ts  CombatSystem.ts  PlayerCombat.ts  AttackTimeline.ts  Combo.ts
│   │                  Dodge.ts  Defense.ts  DamageResolver.ts  Vitals.ts  Adrenaline.ts
│   │                  HitGeometry.ts  Director.ts  WaveTracker.ts  TimeEffects.ts
│   ├── enemy/         Enemy.ts  EnemyBrain.ts          (Phase 2; Wahrnehmung, Navigation folgen)
│   ├── ai/            NavGrid.ts  PathFinder.ts  Navigator.ts  Patrol.ts  Perception.ts  Awareness.ts  Sentry.ts
│   ├── stealth/       StealthSystem.ts  NoiseEvents.ts  Hiding.ts  (Assassination, StoneThrow folgen)
│   ├── world/         GameWorld.ts  ArenaWorld.ts  IslandWorld.ts  TestWorld.ts  Terrain.ts  TerrainBoxes.ts
│   │                  levels.ts  StructureBuilder.ts  IslandLayout.ts  ChunkGrid.ts  EnemyPosts.ts  IslandPhysics.ts
│   │                  Climbs.ts  Discovery.ts  Breakables.ts  BreakableField.ts  Grotto.ts  MapImage.ts
│   ├── rpg/           Stats.ts  Inventory.ts  Equipment.ts  Loot.ts  Leveling.ts  SkillTree.ts
│   ├── quests/        QuestManager.ts  Conditions.ts  Dialogue.ts  Flags.ts
│   ├── vehicles/      Ship.ts
│   ├── audio/         AudioManager.ts
│   ├── save/          SaveManager.ts  migrations.ts
│   ├── ui/            Hud.ts  Menus/  MapView.ts  styles/
│   ├── debug/         DebugOverlay.ts  DebugDraw.ts
│   └── data/          config.json  controls.json  player.json  camera.json  animations.json
│                      testWorld.json  schemas.ts  loadData.ts  weapons.json  enemies.json
│                      look.json  lookSchemas.ts  (Optik: Licht, Himmel, Figuren-Outfits)
│   │                  bricks.json  structures.json  kalos.json  exploration.json  grotto.json  breakables.json  worldSchemas.ts  worldData.ts  (Welt, §8)
│                      abilities.json  attacks.json  loot.json  quests/*.json
└── tests/
    ├── unit/   (vitest)
    └── e2e/    (playwright smoke)
```

---

## 4. Game Loop

```ts
const STEP = 1 / 60;
let acc = 0;

function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.25); // Spiralschutz
  last = now;
  acc += dt * time.scale;                          // Zeitlupe / Hit-Stop
  input.poll();
  while (acc >= STEP) {
    game.fixedUpdate(STEP);   // Spieler → KI → Kampf → Physik → Quests
    acc -= STEP;
  }
  game.render(acc / STEP);    // Interpolation, Animator, Kamera, UI, Render
  requestAnimationFrame(frame);
}
```

Reihenfolge in `fixedUpdate`: Eingabe-Befehle → Spieler-Zustandsmaschine → KI-Gehirne (gestaffelt nach Distanz) → Combat Director → Angriffe/Hitboxen → Physikschritt → Schadensauflösung → Events → Quests/Discovery.

**Hit-Stop** setzt `time.scale` für 40–80 ms auf ~0,05; **Zeitlupe** nach perfektem Ausweichen auf 0,3.

---

## 5. Kampf-Technik

### 5.1 Angriffsdefinition (Daten, `src/data/attacks.json`, Schema `AttackSchema`)

```json
{
  "id": "light1",
  "windup": 0.12, "active": 0.1, "recovery": 0.22,
  "cancelInto": { "dodge": 0.6, "light": 0.75 },
  "damage": 10, "stanceDamage": 5,
  "reach": { "radius": 0.35, "length": 1.8 },
  "parryable": true, "knockback": 0.4, "hitStop": 0.05,
  "pose": "slash"
}
```

Die Trefferform ist in Phase 2 eine Kapsule (`reach`), die vor dem Spieler startet. Sound und Telegrafie sind noch nicht umgesetzt (siehe `docs/specs/COMBAT_ARENA.md` §15).

### 5.2 Ablauf
1. `PlayerCombat` (bzw. `Enemy`) startet einen Angriff → `AttackTimeline` in Phase `windup` (Gegner: Glüh-Telegrafie).
2. Phase `active`: `CombatSystem` prüft pro Schritt die Kapsule gegen die Gegner (`HitGeometry`, Segment-Abstand). Jedes Ziel höchstens einmal je Angriff (`markHit`).
3. Vor dem Treffer: Sichtlinie per Raycast (Wände blockieren), Spieler-Charaktere ausgenommen.
4. Treffer → `DamageResolver`: I-Frames? Parade? Block? → Ergebnis `dodged` / `parried` / `blocked` / `hit`. Schaden, Haltung, Rückstoß und Trefferstopp folgen aus dem Ergebnis.
5. Phase `recovery`: Cancel nur ab `cancelInto`-Anteil (`Combo` für die Kette, `Dodge` für Ausweichen).

### 5.3 Parade-Auflösung
Parade wird **beim Treffer** geprüft: Das Paradefenster (`Defense.parryOpen`, Dauer `parry.window`) ist offen und der Angriff ist `parryable` → Parade-Erfolg. Die Prüfung läuft in `DamageResolver`, damit Frame-Schwankungen keine Rolle spielen.

### 5.4 Zeit
`TimeEffects` verwaltet Trefferstopp (Simulation eingefroren) und Zeitlupe (Ausweichen mit perfektem Timing). Die Kampfsimulation läuft im festen 60-Hz-Takt wie die Bewegung.

---

## 6. KI-Technik

- **Zwei Ebenen:** oben die Wachsamkeit (`ai/Awareness.ts`: patrol/suspicious/search/return/alert/combat), darunter im Kampf die Taktik (`enemy/EnemyBrain.ts`). `ai/Sentry.ts` verbindet je Wache Sicht (`Perception`) und Gehör (`stealth/NoiseEvents`) mit der Wachsamkeit. `stealth/StealthSystem.ts` liefert je Schritt die Lage für alle und gibt Rufe weiter. Außerhalb des Kampfs bewegt `enemy/EnemyWatch.ts` die Wache. In Arena und Duell gibt es keine Sentry, Gegner kämpfen sofort. Anzeigen (`figure/AwarenessMarker`, `ui/StealthHud`, `rendering/HideoutView`, `debug/AiDebug`) lesen nur.
- **Perception** prüft Sicht max. 10×/s pro Gegner, Geräusche ereignisgesteuert.
- **CombatDirector** vergibt Tokens je Frame-Takt (5 Hz), mit Rückfallverzögerung und Zufallsfehlern.
- **Navigation** ([specs/STEALTH.md](specs/STEALTH.md) §10): `ai/NavGrid.ts` rastert die Insel beim Laden aus Gelände und Kollisionsquadern (mehrere Knoten je Geländezelle, eine Höhe je Knoten). `ai/PathFinder.ts` sucht per A\* und liefert bei unerreichbarem Ziel den Weg zum nächsten Punkt. `ai/Navigator.ts` hält den Weg je Gegner, `ai/Patrol.ts` die Route. Zerbrechliches sperrt Knoten, bis es zerbrochen ist. Arena und Duell haben kein Raster; dort gilt die seitliche Umgehung. Werte in `data/stealth.json`. Die Bewegung eines Gegners liegt in `enemy/EnemyMovement.ts`.
- **LOD der KI:**

| Distanz | Update |
|---|---|
| < 40 m | voll, 60 Hz Bewegung, 10 Hz Wahrnehmung |
| 40–120 m | 5 Hz, keine Wahrnehmung außer Alarm |
| > 120 m | eingefroren / nur Patrouillen-Zeitstempel |

---

## 7. Figuren und Animation (Klötzchen)

- **FigureRig:** `Object3D`-Hierarchie: `root → hips → (torso → head, arm → elbow → wrist), leg → knee → ankle`. Jedes Teil ein eigenes Mesh, Materialien geteilt.
- **Posen** als JSON (Euler-Winkel je Gelenk + Root-Offset). Clips = Folgen von Posen mit Zeiten und Easing.
- **Animator:** spielt Clips, blendet (Crossfade 0,08–0,15 s), additive Schichten (Atmen, Treffer-Wackler), Squash & Stretch über Skalierung.
- **Animation Events** (z. B. `hitbox_on`, `footstep`) kommen aus der Angriffsdefinition, **nicht** aus der Animation – Logik bleibt autoritativ.
- Viele Figuren: gleiche Teilgeometrie → später `InstancedMesh` je Teiltyp (ab > 30 Figuren).

### 7.2 Übertragene Bewegungen und Kampfzüge (Spezifikation: [specs/COMBAT_MOVES.md](specs/COMBAT_MOVES.md))

- **Werkzeug statt Laufzeit-Import:** `tools/bakeMotions.js` rechnet CC0-Bewegungen auf unsere Gelenke um und schreibt `data/motions.json`. Das Spiel lädt keine GLB-Dateien und kennt keine fremden Skelette.
- **Clips:** `AnyClip` = Keyframe-Clip (`animations.json`) oder übertragener Clip (`BakedClip`). `loadAnimationsConfig` führt beide zusammen, bei gleichem Namen gewinnt der übertragene.
- **Überblendung** zwischen Clips läuft auf dem kürzesten Drehweg (`core/quat.ts`).
- **`FigureRig`:** zusätzliche Gelenke `ankleL/R`; Maße aus `look.json` → `figures.proportions`; Schild an der linken Hand.
- **Angriff und Clip:** `animation/AttackClip.ts` bildet die Simulationszeit auf die Clip-Zeit ab. Die Simulation bleibt maßgeblich.
- **`combat/MoveSelector.ts`** wählt den Angriff aus der Situation, **`combat/Lunge.ts`** liefert den Schritt nach vorn. Beide sind rein und getestet.
- **Gegner:** `enemy/AttackPlan.ts` (nächster Angriff), `enemy/Footwork.ts` (Umkreisen), `enemy/EnemyFigure.ts` (Darstellung, aus `Enemy.ts` herausgelöst).
- **`combat/PlayerMotion.ts`** übersetzt den Kampfzustand in Clips, **`combat/InputBuffer.ts`** merkt Tasten vor, **`combat/Targeting.ts`** wählt das Ziel, **`combat/hudSnapshot.ts`** fasst den Zustand fürs HUD zusammen.
- **Modus:** `GameOptions.mode` (`arena` oder `duel`) bestimmt Wellen und Testwelt (`arena.json` → `duel`); `kalos` startet die Insel (§8.4).
- **Tasten-Hilfe:** `ui/KeyHelp.ts`, Aktion `help` (H). Reine Anzeige, pausiert nicht.
- **Kampfstellung:** `animation/StanceClips.ts` wählt Seitwärts-, Rückwärts- und Vorwärtslauf relativ zum Gegner.

### 7.3 Modellierte Figuren (Spezifikation: [specs/HERO_FIGURE.md](specs/HERO_FIGURE.md))

- Ausnahme von §7.2 („keine GLB zur Laufzeit“): `src/assets/hero.glb` sowie die Wachen `soldier.glb`, `captain.glb`, `heavy.glb` enthalten **nur starre Netze** je Gelenk, kein Skelett, keine Animationen. Die Bewegungen bleiben unsere Posen.
- Die Wachen entstehen aus demselben Bauplan wie die Spielfigur (`tools/blender/figure_style.py`, Umgebungsvariable `FIGUR`). Ihre Farben müssen zu den Outfits in `look.json` passen.
- `figure/FigureModel.ts` lädt jede Datei einmal beim Start (`GLTFLoader` aus Three.js) und liefert Netze je Gelenk. `FigureRig` hängt sie an seine Gelenke; ohne Modell baut es wie bisher die Klötzchenfigur.
- Auswahl über `outfit.model` in `look.json`.

### 7.1 Kampfanimation (geplant, Spezifikation: [specs/COMBAT_ANIMATION.md](specs/COMBAT_ANIMATION.md))

Stand: **nicht umgesetzt.** Der Ist-Stand weicht von §7 oben ab: Es gibt nur lineare Überblendung, kein Easing, keine additive Schicht, kein Squash & Stretch, das Becken verschiebt sich nur in Y. Die Runde schließt diese Lücke und ändert folgende Schnittstellen. Reihenfolge: erst dieses Dokument, dann Code.

- **`Pose`** (`data/schemas.ts`) erhält `root` (Versatz x, y, z in m, plus Neigung) und Becken-Winkel. Felder sind optional und standardmäßig 0, bestehende Clips laden unverändert.
- **Zwischengelenke** (Entscheidung E5, umgesetzt): `elbowL/R` (Ellbogen), `wristL/R` (Handgelenk, Waffe und Schild hängen daran), `kneeL/R` (Knie). Jeder Arm und jedes Bein besteht aus zwei Teilen, Oberarm/Unterarm und Oberschenkel/Unterschenkel. Die Gelenke sind Standard 0, bestehende Clips laden unverändert.
- **Keyframes** erhalten ein optionales `ease` (`linear`, `easeIn`, `easeOut`, `easeInOut`, `overshoot`). Clips erhalten optionale Ereignismarken (nur Darstellung, keine Spiellogik).
- **Animator** bekommt eine additive Federschicht für Treffer (`animation/HitReaction.ts`, rein, ohne Three.js, getestet): Eingabe Trefferrichtung relativ zur Blickrichtung und Stärke, Ausgabe additive Pose.
- **Reaktions-Clips** (`hitLight`, `hitHeavy`, `stagger`, `parryRecoil`, `blockRecoil`, `knockdown`, `getUp`) für Spieler und Gegner in `animations.json`. Zuordnung und Stärken in Daten, nicht im Code.
- **Zerfall:** `rendering/FigureShatter.ts` nutzt die pro Gelenk gebackenen Meshes aus `PartBuilder.bake` als Teile. Ballistik ohne Rapier, reine Darstellung. Gegnerphysik ist bei Tod bereits entfernt.
- **Effekte:** `rendering/HitEffects.ts` (Splitter, Ringwelle, Funken, Symbole „!“ und „?“). Liest Ereignisse vom EventBus, verändert nie Spielzustand.
- **Ereignisse:** `CombatSystem` meldet Treffer mit Richtung, Stärke und Ergebnis (`hit`, `blocked`, `parried`, `dodged`) auf dem EventBus. Darstellung abonniert, die Simulation bleibt maßgeblich.
- **Debug:** Animations-Betrachter im `DebugOverlay` (Clip wählen, Zeitlupe, JSON neu laden).

---

## 8. Welt

Spezifikation: [specs/WORLD_KIT.md](specs/WORLD_KIT.md).

### 8.1 Bausteine und Instancing
- Jeder Baustein-Typ = eine Geometrie (`bricks.json`, `rendering/BrickShapes.ts`). Ein `InstancedMesh` je Typ über alle geladenen Chunks, Farbe pro Instanz. So hängen die Draw Calls von der Zahl der Typen ab, nicht von der Zahl der Chunks.
- Statische Kollision: zusammengefasste Quader je Mauerstück, nicht pro Stein.
- Zerstörbare Objekte: vorgefertigte „Zerlegung" in 10–40 Steine, beim Bruch als Rapier-Dynamikkörper für max. 3 s, dann ausblenden.

### 8.2 Level-Workflow
1. Baupläne in `structures.json` aus Teilen (Mauer, Platte, Dach, Säule …), Insel in `<insel>.json` (Gelände, Wege, Plätze, Bauwerke, Streuung, Gegner-Posten).
2. Zod prüft beim Laden, `validateIslandReferences` die Querverweise.
3. Unit-Tests prüfen die Spielbarkeit: Jeder Ort ist vom Startpunkt erreichbar, Bauwerke stehen auf ebenem Grund.
4. Das Wege-Raster (§6) entsteht aus denselben Kollisionsquadern.

Blender mit glTF-Import war der frühere Plan. Er bleibt möglich für Einzelstücke, ist aber nicht der Weg für das Layout: Daten sind im Repository vergleichbar, testbar und ohne Zusatzwerkzeug änderbar.

### 8.3 Chunks
- 64 × 64 m. Radien für Kollision, Nah-Details und Ausstattung stehen in den Insel-Daten (`streaming`). Fernes Gelände bleibt in einfacher Form sichtbar.
- Höchstens ein Chunk je Simulationsschritt bzw. Bild wird aufgebaut, der nächste zuerst. Beim Start und nach einem Neustart sofort alle nötigen.
- Inseln = getrennte Pakete, Laden beim Ablegen des Schiffes (Phase 6).

### 8.4 Schnittstelle `GameWorld`
`Game` kennt nur `world/GameWorld.ts`: `fixedUpdate(Spielerposition)`, `frame(Sekunden, Spielerposition)`, `settle(Position)` (alles Nötige sofort laden), `dispose()`. `ArenaWorld` (Arena, Duell) und `IslandWorld` setzen sie um, `world/levels.ts` wählt zum Modus Welt, Startpunkt, Optik und Gegnerquelle. Gegner kommen über `EnemySource` (`combat/EnemySource.ts`): `WaveTracker` für Wellen, `world/EnemyPosts.ts` für feste Posten.

### 8.5 Erkundung, Wasser, Zerstörbares (WORLD_KIT §9 bis §11)
- `core/createParts.ts` baut alle Systeme auf, `core/Game.ts` führt die Hauptschleife.
- Regeln als reine Logik in `world/`: `Climbs`, `Discovery`, `Breakables`, `Grotto`, `MapImage`. `world/BreakableField.ts` hält Treffer, Kollision und Bild zusammen (`rendering/BreakableView.ts`, `rendering/GrottoView.ts`). `player/Climb.ts` führt das Klettern aus, `camera/Flight.ts` die Kamerafahrt.
- `core/Exploration.ts` verbindet sie mit der UI (`ui/MapScreen`, `ui/ExploreHud` mit Kompass, Ortsnamen und Hinweis). Die UI meldet nur Befehle zurück.
- `GameWorld` liefert zusätzlich Wassertiefe, nimmt Schläge auf Zerbrechliches an und setzt es beim Neustart zurück.
- Die Figur fragt die Wassertiefe über `WaterQuery` ab; Sperren über tiefem Wasser gelten per Kollisionsgruppe nur für Gegner.

---

### 8.6 Belebung der Insel (Spezifikation: [specs/LIVING_WORLD.md](specs/LIVING_WORLD.md))
- Reine Darstellung. Werte in `data/scenery.json` (`data/sceneryData.ts`).
- `IslandView` besitzt Wiese (`Meadow`) und Tiere (`Wildlife`); beides verschwindet in der Grotte mit der Insel.
- `GroundColor` mischt die Bodenfarbe aus Rauschen; Gelände und Gras benutzen dieselbe.
- `SkyDome` zeichnet Verlauf, Wolken, Sonne und ferne Ketten; `Lighting` steuert Licht und Dunst.
- Die Welt meldet über `IslandContext.setOutdoors` nur die Stärke des Winds; `AudioManager` macht daraus Rauschen.

---

## 9. Speichern

```ts
interface SaveGame {
  version: number;            // Schema-Version
  savedAt: string;
  player: { pos: Vec3; island: string; level: number; xp: number; hp: number };
  inventory: ItemInstance[]; equipment: Record<Slot, string | null>;
  skills: string[]; flags: Record<string, boolean | number | string>;
  quests: Record<string, QuestState>; world: { discovered: string[]; cleared: string[]; control: Record<string, number> };
  bounty: { level: number; hunters: HunterState[] };
}
```
- `migrations.ts`: Funktion pro Versionssprung (`v1 → v2`), Tests mit gespeicherten Beispiel-Saves.
- 3 manuelle Slots + Autosave + Export/Import als Datei.

**Vorstufe (seit 24.12.2026, `src/save/SaveStore.ts`):** ein einziger automatischer Spielstand der Insel im LocalStorage (`pelagos.save`, Version 1, mit Zod geprüft): Standort, Blickrichtung, bekannte und besuchte Orte. Gegner und Zerbrochenes werden nicht gespeichert. Keine neue Abhängigkeit; IndexedDB, Slots und das volle `SaveGame` folgen mit Inventar und Quests. Ein unlesbarer oder fremder Eintrag gilt als „kein Spielstand“. Start und Pause sind dasselbe Menü (`src/ui/PauseMenu.ts`). Beim Laden ohne `?modus=`/`?ort=` liegt es über dem angehaltenen Spiel am gespeicherten Standort. Ein neuer Ort oder eine Übung wird im SessionStorage (`pelagos.choice`) vermerkt und lädt neu. Die Tasten stehen einmal in `src/ui/controlGroups.ts`, für Menü und Tasten-Hilfe.

---

## 10. Performance-Budgets (Zielhardware: Mittelklasse-Laptop 2023, integrierte GPU)

| Budget | Wert |
|---|---|
| Frame | 16,6 ms (Sim ≤ 4 ms, Render ≤ 10 ms) |
| Draw Calls | < 300 |
| Dreiecke sichtbar | < 1,5 Mio |
| Aktive KI voll | ≤ 12 |
| Schattenwerfende Lichter | 1 (Sonne, Cascaded/angepasste Shadow-Box) |
| Texturen | Atlas, KTX2, max. 1024² |
| Erst-Download | < 25 MB bis spielbar, je weitere Insel < 20 MB |
| Speicher | < 1 GB |

Messung automatisch: Debug-Overlay + `?bench`-Modus mit festem Kameraflug, Ergebnis in Konsole.

---

## 11. Bauen, Testen, Veröffentlichen

```bash
npm install          # Abhängigkeiten
npm run dev          # Dev-Server (http://localhost:5173)
npm test             # Vitest
npm run test:e2e     # Playwright-Smoke-Test
npm run lint         # ESLint + tsc --noEmit
npm run assets       # Asset-Pipeline (Komprimierung, Level-Build)
npm run build        # Produktionsbuild nach dist/
npm run preview      # Build lokal testen
```

- **Definition of Done** je Aufgabe: Typprüfung grün, Tests grün, keine neuen Konsolenfehler, im Browser gespielt, `DEVELOPMENT_STATUS.md` aktualisiert.
- Veröffentlichung: `dist/` ist rein statisch → beliebiges statisches Hosting (itch.io, Netlify, eigener Server). WASM mit korrektem MIME-Typ ausliefern.

---

## 12. Regeln für KI-gestützte Entwicklung

Diese Regeln stehen zusätzlich in `CLAUDE.md`:

1. Vor jeder Arbeit: `docs/DEVELOPMENT_STATUS.md` und die zuständige Spezifikation in `docs/specs/` lesen.
2. Ein Auftrag = ein System oder eine klar umrissene Funktion. Keine Architekturänderungen nebenbei.
3. Schnittstellen aus diesem Dokument nicht stillschweigend ändern – erst Dokument, dann Code.
4. Keine Spielwerte im Code; neue Werte in `src/data` + Zod-Schema.
5. Logik ohne Three.js-Abhängigkeit, wo möglich, und mit Unit-Tests.
6. Keine Datei über ~400 Zeilen; keine Klasse mit mehr als einer Verantwortung.
7. Keine neuen Abhängigkeiten ohne Begründung.
8. Keine fremden Marken, Figuren, Namen oder Assets ohne Lizenz (siehe REVIEW K1); jede Fremd-Datei in `ASSETS_LICENSES.md`.
9. Nach jeder Aufgabe: Status aktualisieren, bekannte Fehler eintragen.

---

## 13. Menü, Hilfe und Zeitlupen-Darstellung (Phase 2)

- **Pausenmenü** (`ui/PauseMenu.ts`, `ui/styles/menu.css`): Esc bzw. Gamepad-Start (Taste `menu` in `controls.json`) öffnet das Menü und pausiert die Simulation. Zwei Reiter: „Menü“ (Schaltflächen „Weiter“ und „Neustart“) und „Steuerung“ (alle Tasten, gruppiert nach Bewegen, Kampf, System). Die Kopfzeile enthält den Link zur Spieleübersicht (Hub). Das Menü öffnet immer auf „Menü“. Schließen stellt den vorherigen Pausenzustand wieder her.
- **Startnotiz:** Beim Start blendet das Menü für `controls.json` → `menuHintSeconds` Sekunden eine Kurzhilfe ein. Die Dauer kommt aus den Daten.
- **Zeitlupen-Darstellung:** `Battle.slowMotion` zeigt, ob die Zeitlupe nach perfektem Ausweichen läuft. `Game` setzt dann die CSS-Klasse `slowmo` am Body (entsättigtes Bild, dunkler Rand). Die Simulation ändert sich dadurch nicht.
- **Menü und Kampf:** Das Menü liest den Zustand nicht selbst. Es sendet nur Befehle an `Game` (`toggleMenu`, `closeMenu`, Neustart über `resetPlayer`).

## 14. Ton (Kampfgeräusche und Musik)

- **Keine Audiodateien.** Alle Geräusche entstehen zur Laufzeit mit der Web Audio API aus Daten (`src/data/audio.json`, Schema in `data/audioData.ts`). Keine neue Abhängigkeit, keine fremden Samples, keine Lizenzfragen.
- **Aufbau:** `audio/AudioManager.ts` besitzt den `AudioContext`, die Gruppen-Schalter und die Musik. `audio/Voices.ts` spielt eine Klangdefinition (Rauschen mit Filter oder Ton mit Tonhöhenverlauf). `audio/MusicLoop.ts` plant die Melodie mit einem Vorlauf-Scheduler. `audio/AudioSettings.ts` liest und schreibt die Schalter.
- **Auslösen:** Die Kampflogik ruft `sound(cue)` auf; sie kennt keine Töne. Namen der Klänge: `SoundCue` (aus `audio.json`). Die Logik meldet nur, was passiert ist (Schwung, Ausweichen, Treffer, Block, Parade, Holz, Fallen). Der Ton selbst kommt aus der Datei.
- **Gruppen:** Jeder Klang gehört zu einer Gruppe (`swing`, `dodge`, `impact`, `guard`, `fall`), dazu `ambient` (Wind, `audio/AmbienceLoop.ts`) und `music`. Der Spieler schaltet jede Gruppe einzeln im Pausenmenü (Reiter „Ton“).
- **Speichern:** Die Schalter liegen im LocalStorage (Schlüssel `pelagos.sound`), wie in §9 vorgesehen. Fehlt der Eintrag oder ist er unlesbar, sind alle Gruppen an.
- **Browser-Regel:** Der `AudioContext` entsteht erst nach der ersten Eingabe (Klick oder Taste). Vorher ist der Ton stumm, ohne Fehler.
- **Fehlt Web Audio** (z. B. in Tests), bleibt alles stumm und die Logik läuft unverändert weiter.
