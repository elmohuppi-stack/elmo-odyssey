# Spezifikation: Kampfanimation (Rig, Reaktionen, Zerfall, Effekte)

Status: **geplant, nicht umgesetzt** (Entwurf vom 20.12.2026, wartet auf Freigabe). Einordnung: Nachbesserung von Phase 2 nach dem Playtest-Eindruck, vor Phase 2b. Ein Auftrag = ein System: Diese Runde ändert Figuren-Rig, Animation und Darstellung von Treffern. Spielwerte (Schaden, Haltung, Zeiten der Angriffe) bleiben unverändert.

## 1. Anlass und Ziel

Playtest-Urteil: Der Kampf wirkt statisch. Die Kämpfer bewegen sich kaum, Treffer zeigen nur weißes Aufleuchten und Zittern, das Sterben ist nicht animiert, auch nicht das des Spielers.

Ursachen im Code (Stand 20.12.2026):

| Beobachtung | Ursache |
|---|---|
| Treffer ohne Reaktion | `Enemy.takeHit` setzt nur `flashLeft` und Rückstoß. Der Clip `hurt` existiert, wird für Gegner nie abgespielt. |
| Tod ohne Animation | `Enemy.view` kippt die Figur im selben Frame um −90° und senkt sie um 0,6 m. Die Spielerfigur hat keine Todesdarstellung. |
| Figuren starr | `FigureRig` hat 6 Gelenke, die sich nur drehen. Das Becken kann nur in Y verschoben werden. Keine Neigung, kein Ausfallschritt, keine Gewichtsverlagerung. |
| Bewegung mechanisch | Clips haben 2–5 Keyframes, `ClipSampler` blendet nur linear. BAU §7 sieht Easing, additive Schichten und Squash & Stretch vor, im Code gibt es sie nicht. |
| Treffer richtungslos | Treffer von vorn, hinten und der Seite sehen gleich aus. Das Ausweichen hat keine Richtung. |

Ziel: Treffer, Paraden, Ausweichen und Tod sind im Bild sofort lesbar und fühlen sich wuchtig an. Der Spielzeug-Look bleibt (E1, ART_PASS §2). Skinning und Fremdmodelle sind ausgeschlossen (Look, Lizenz).

## 2. Vorbild: LEGO-Spiele

Quelle: Screenshots aus „LEGO Batman: Legacy of the Dark Knight“ (Standbilder, vom Auftraggeber geliefert) und Allgemeinwissen zu LEGO-Spielen. Dokumentiert werden **Prinzipien**, kein Material. Keine fremden Assets, Marken oder Figuren (CLAUDE.md). Standbilder zeigen kein Timing; Zeiten legen wir im Playtest fest.

| Beobachtung | Übernahme |
|---|---|
| Rotes „!“ über Gegnern, die gleich angreifen | Symbol über dem Gegner während der Telegrafie, zusätzlich zum Leuchten (S2) |
| „?“ über benommenen Gegnern | Symbol über wehrlosen Gegnern, zeigt das Konter-Fenster an (S2) |
| Gegner liegen flach am Boden, andere stehen noch | Zustand Niederschlag: hinfallen, kurz liegen, aufstehen (S2) |
| Kopf, Rumpf, Arme, Beine liegen einzeln; der Kopf springt zuerst ab | Zerfall in Teile beim Tod (S3) |
| Bunte Noppen und Münzen spritzen aus Treffern in Schlagrichtung | Splitter-Stoß am Trefferpunkt, nur Optik (S4) |
| Heller Leuchtring an der Trefferstelle | Ringwelle mit Funken (S4) |
| Rote Umrisslinie um Gegner, Kampfzähler ×1 ×2 ×3 | Kontur optional (S5), Zähler und Münzen gehören zu `IDEAS.md` (neue Spielelemente) |

Nicht übernommen: dunkle Nachtstimmung, feine Gelenke der Vorlage. Wir haben ein helles Setting und starre Klötzchenteile.

## 3. Umfang

Fünf Stufen. Jede ist einzeln im Spiel abnehmbar. Reihenfolge: S1 → S2 → S3 sind der größte Gewinn, S4 und S5 folgen.

### S1 Rig und Animationssystem
- **Pose** bekommt Becken-Rotation (`hips` als Gelenk mit Euler-Winkeln) und einen Root-Versatz `root` (x, y, z in Metern, relativ zur Figur) plus Root-Neigung. Damit sind Rückstoß-Beugen, Ausfallschritt und Gewichtsverlagerung möglich.
- Optional **Ellbogen und Knie** als Zwischengelenke (Entscheidung E5). Standard: nur wenn die Optik der Teile es zulässt.
- **Easing pro Keyframe** (`linear`, `easeIn`, `easeOut`, `easeInOut`, `overshoot`), Clip-Ereignismarken (Namen, vom Code abgefragt, keine Spiellogik).
- **Additive Schicht** über dem laufenden Clip: federnder Zucken-Layer mit Richtung und Stärke (für Treffer in jedem Zustand).
- **Animations-Betrachter** im Debug-Overlay: Clip wählen, Zeitlupe, Neuladen der `animations.json` ohne Kampf.
- Rückwärtskompatibel: bestehende Clips laden weiter, fehlende neue Felder sind 0.
- BAU §7 wird entsprechend ergänzt (siehe unten, erledigt).

### S2 Trefferreaktionen
- Reaktions-Clips: `hitLight`, `hitHeavy`, `stagger` (Haltung gebrochen), `parryRecoil`, `blockRecoil`, `knockdown`, `getUp`. Richtungsvarianten vorn, hinten, links, rechts aus Trefferrichtung relativ zur Blickrichtung.
- Spieler und Gegner nutzen dieselben Reaktions-Clips. Gegner bekommen pro Typ ein Ausdrucks-Profil in `animations.json` (Schwerer Kämpfer wuchtiger, kürzere Auslenkung).
- Der weiße Ganzkörper-Blitz wird zu einem kurzen Blitz (≤ 2 Frames), dazu Squash & Stretch am Root und eine federnde Auslenkung.
- Niederschlag bei schwerem Treffer, Haltungsbruch oder Konter. Liegedauer und Aufsteh-Zeit stehen in `enemies.json`.
- Symbole „!“ (Telegrafie) und „?“ (wehrlos) über dem Gegner. Reine Darstellung, liest `Enemy`-Zustand.
- Die Simulation (Fenster, I-Frames, Wehrlosigkeit) bleibt maßgeblich. Die Darstellung folgt dem Zustand, nicht umgekehrt.

### S3 Tod und Zerfall
- **Gegner:** kurzer Todeswurf in Schlagrichtung, dann Zerfall: Kopf springt zuerst ab, danach Rumpf, Arme, Beine. Waffe und Schild fliegen als eigene Teile, sofern sie als eigene Gruppen gebaut werden können (Entscheidung E6). Teile fliegen ballistisch, prallen am Boden ab, bleiben kurz liegen und blenden aus.
- **Spieler:** Zusammenbrechen (Knie, dann nach vorn), Zeitlupe, Kamera nähert sich langsam. Danach „Gefallen“. Kein Zerfall beim Spieler (Entscheidung E2).
- Rein visuell: einfache Wurfbahn per eigener Integration, **kein Rapier**. Die Gegnerphysik ist bei Tod schon entfernt (`Enemy.die`).
- `PartBuilder.bake` fasst Teile pro Gelenk zu einem Mesh pro Oberfläche zusammen. Diese gebackenen Gelenk-Meshes sind direkt die Zerfallsteile. Draw-Call-Budget prüfen (Welle 1: 133, Grenze 300). Zerfallsteile werden nach der Lebensdauer freigegeben.

### S4 Angriffe und Ausweichen mit Wucht
- Alle Angriffs-Clips bekommen Ausholen, Haltephase beim Treffer und Nachschwung. Ausfallschritt mit Root-Versatz und Beckendrehung.
- Waffen-Schweiflinie, Splitter-Stoß in Schlagrichtung, Ringwelle am Trefferpunkt (Parade und perfektes Ausweichen größer).
- Ausweichen gerichtet: Rolle oder Hechtsprung in Bewegungsrichtung (löst den Punkt aus `IDEAS.md`). Bewegung und I-Frames bleiben wie in `combat.json`.
- Parade und Block mit sichtbarem Aufprall am Schild.

### S5 Feinschliff
- Idle und Gehen mit Atmen und Gewichtsverlagerung, Gegner in Lauerstellung statt im Standbild.
- Sekundärbewegung: Umhang und Helmkamm schwingen nach (additive Schicht).
- Optional: rote Kontur um angreifende Gegner für Lesbarkeit im Gruppenkampf (Inverted Hull, nach `IDEAS.md`).
- Playtest und Abnahme.

## 4. Daten

Alle Zeiten, Winkel und Stärken stehen in JSON mit Zod-Schema (CLAUDE.md), nichts davon im Code.

- `animations.json`: neue Pose-Felder (`root`, `hips`-Winkel), Easing pro Keyframe, Ereignismarken, Reaktions-Clips.
- `combat.json` oder neu `reactions.json`: Zuordnung Trefferart und Richtung → Clip, Stärke der Federauslenkung, Dauer des Niederschlags.
- `enemies.json`: pro Typ Reaktionsprofil (Auslenkungsfaktor, Liegedauer).
- `look.json`: Farben und Größe der Splitter, Dauer und Stärke des Zerfalls.

## 5. Architektur

Neue oder erweiterte Teile (Details in BAU §7):
- `animation/ClipSampler.ts`, `Animator.ts`: Easing, Ereignisse, additive Schicht.
- `animation/HitReaction.ts` (neu, rein, ohne Three.js, mit Tests): wählt Clip und Richtung aus Trefferdaten, treibt die Feder.
- `figure/FigureRig.ts`: Becken-Gelenk, Root-Versatz, optional Zwischengelenke.
- `rendering/FigureShatter.ts` (neu): Zerfall in Teile, Wurfbahn, Ausblenden.
- `rendering/HitEffects.ts` (neu): Splitter, Ringwelle, Funken, „!“ und „?“.
- `combat/`: bleibt unverändert, außer dass `CombatSystem` Treffer-Ereignisse mit Richtung und Stärke auf den EventBus legt, die Darstellung abonniert sie. UI und Effekte lesen nur.

## 6. Tests und Abnahme

| Kriterium | Abnahme |
|---|---|
| Treffer sichtbar | Jeder Treffer zeigt eine Reaktion in der richtigen Richtung, auch während eines Angriffs des Gegners |
| Tod sichtbar | Gegner fallen und zerfallen, der Spieler bricht zusammen, bevor „Gefallen“ erscheint |
| Lesbarkeit | „!“ erscheint vor jedem Angriff, „?“ in jedem Konter-Fenster, Treffer auch bei 4 Gegnern erkennbar |
| Wucht | Angriffe haben erkennbares Ausholen und Nachschwung; Playtest: „fühlt sich wuchtig an“ (3 von 5) |
| Technik | Draw Calls < 300, FPS im Overlay vorher und nachher notiert, keine neuen Konsolenfehler |
| Logik | Simulation unverändert: alle bestehenden Kampftests grün; neue Tests für Reaktionswahl, Easing, Feder und Zerfall-Zeitplan |
| Rückwärtskompatibel | Alte Clips spielen unverändert |

## 7. Entscheidungen

- [x] E5 Zusätzliche Gelenke (Ellbogen, Knie): umgesetzt nach Freigabe. Ellbogen, Handgelenk und Knie als Gelenke mit Standard 0 (siehe BAU §7.1). Clips setzen Knie aus der Beinbewegung, Ellbogen bei Angriffen und Armhaltung.
- [ ] E2 Spielertod: Zusammenbrechen ohne Zerfall (Empfehlung) oder auch Zerfall?
- [ ] E6 Waffe und Schild als eigene Zerfallsteile: dafür müssen sie als eigene Gelenk-Gruppen gebaut werden (kleiner Umbau in `EquipmentVisuals`). Empfehlung: ja, weil das im Bild den Reiz ausmacht.
- [ ] E7 Zerfall als Todesdarstellung oder realistischerer Fall mit Ausblenden? Empfehlung: Zerfall, passt zum Spielzeug-Look.

## 8. Außerhalb des Umfangs (nach `IDEAS.md`)

Kampfzähler, Münzen oder Noppen zum Einsammeln, Finisher und Kill-Cam, neue Manöver (Schildstoß, Sprungangriff), Sound.
