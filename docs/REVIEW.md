# Konzept-Review: „Odyssey – The Lost Islands" (Konzept 1.0)

Stand: 19.12.2026 · Ergebnis: **Konzept ist tragfähig, braucht aber sechs Korrekturen, bevor Code entsteht.**

Dieses Dokument hält fest, was am Ausgangskonzept gut ist, was geändert wurde und warum. Die überarbeiteten Inhalte stehen in [VISION.md](VISION.md), [GAME_DESIGN.md](GAME_DESIGN.md), [PLAN.md](PLAN.md) und [BAU.md](BAU.md).

---

## 1. Was am Konzept stark ist (bleibt)

- **Kampf zuerst.** „Erst wenn der Kampf Spaß macht, wird die Welt vergrößert" ist die wichtigste Regel des ganzen Dokuments.
- **Klare Nicht-Ziele** (kein Multiplayer, keine Seeschlachten, keine Sprachausgabe).
- **Combat Director** statt „alle greifen gleichzeitig an".
- **Zeitgesteuerte Hitboxen** statt Mesh-Kollision für Nahkampftreffer.
- **Klettern über markierte Kanten** statt freier Kletterphysik.
- **Datengetriebene Definitionen** für Waffen, Gegner, Fähigkeiten.
- **Vereinfachte Seefahrt** als Transportmittel.
- **HTML/CSS für Menüs**, Three.js nur für die Welt.
- **Mythologie als eigene Identität** – die Schlussidee ist die beste Idee im Dokument und wird in dieser Fassung zum Kern erhoben.

---

## 2. Kritische Korrekturen

### K1 – Rechtliches: keine fremden Marken, Namen oder Bilder

**Problem:** Das Konzept nennt Assassin's Creed Odyssey als Vorlage, übernimmt Fähigkeitsnamen 1:1 („Spartan Kick", „Overpower", „Hero Strike", „Ring of Chaos"), beschreibt die Figuren als „Playmobil" (im Auftrag: „Lego") und bindet Fremdbilder von Etsy, Ubisoft-Screenshots, Synty-Assets usw. ein. Bei einer Veröffentlichung sind das Marken- und Urheberrechtsrisiken.

**Änderung:**
- Genre und Mechaniken (Action-RPG, Parieren, Attentate, Kopfgeld-Jäger) sind frei nutzbar – Namen, Figuren, Look und Bilder anderer Spiele nicht.
- Eigene Fähigkeitsnamen (siehe GAME_DESIGN §4.5), z. B. *Stierstoß*, *Zorn des Ares*, *Hermes-Hieb*, *Wirbel der Winde*.
- Eigener Figurenstil: **„Klötzchenfigur"** – eine eigene Spielzeug-Ästhetik (Steckteile, zylindrischer Kopf, Greifhände), aber kein Nachbau einer Lego- oder Playmobil-Figur, keine Noppen-Logos, keine Markennamen in Spiel, Code oder Marketing.
- Referenzbilder nur intern als Moodboard, nie im Repository oder Build.
- Arbeitstitel „Odyssey – The Lost Islands" liegt zu nah an „Assassin's Creed Odyssey". Vorschlag: **„Die verlorenen Inseln"** (intern Codename `elmo-odyssey`). Finaler Titel vor Veröffentlichung prüfen.

### K2 – Stilentscheidung „Lego" vs. „Playmobil" klären – und als Vorteil nutzen

**Problem:** Auftrag sagt Lego-ähnlich, Konzept sagt Playmobil. Das ist nicht nur Optik, sondern eine Technikentscheidung.

**Empfehlung: Klötzchen-Welt mit Steckfiguren.** Das löst das im Konzept selbst genannte **größte Risiko (Animationen)**:

| Thema | Klassisch (Konzept) | Klötzchen-Ansatz (neu) |
|---|---|---|
| Figuren | Geskinnte Meshes, Rigging, Animationsbibliothek | **Starre Teile** (Kopf, Torso, Arme, Hände, Beine) in einer Hierarchie – kein Skinning |
| Animationen | Blender-Clips, Blending, Retargeting | **Prozedurale Keyframes im Code** (Rotation weniger Gelenke), Pose-Daten als JSON |
| Gebäude | Modellierte Assets, Stil-Wildwuchs | Aus einem **Baustein-Set** zusammengesetzt, automatisch einheitlicher Stil |
| Zerstörung | „nicht vorgesehen" | Ausgewählte Objekte **zerfallen in Steine** – billig, lustig, markentypisch |
| Rendering | viele Einzelmeshes | Steine per **InstancedMesh** – sehr effizient |

Steife, ruckartige Spielzeugbewegungen sind hier Stilmittel, kein Mangel. Hit-Stop, Squash & Stretch und Partikel ersetzen fehlende Animationsfeinheit.

### K3 – Steuerung hat Lücken und Doppelbelegungen

**Problem:** Parieren/Blocken hat keine Taste. Sprinten fehlt (Shift ist Ausweichen). Bogen fehlt. R „Spezialfähigkeit" konkurriert mit 1–4. F für Schleichen ist ungewöhnlich. Kein Gamepad.

**Änderung:** Neue Belegung in GAME_DESIGN §3.2, inklusive Gamepad (Gamepad-API ist im Browser billig und für Action-Kampf sehr wertvoll) und frei belegbarer Tasten.

### K4 – Kampf braucht „Lesbarkeit", nicht nur Mechanik

**Problem:** Das Konzept beschreibt *was* der Spieler kann, aber nicht, *woran er erkennt, was er tun soll*. Ohne das wirkt Parieren zufällig.

**Ergänzt:**
- **Angriffs-Telegrafie:** Jeder gegnerische Angriff hat eine sichtbare Ausholphase. Normale Angriffe = weißes Aufblitzen (parierbar), **rote Angriffe = nicht parierbar, nur ausweichen**. Damit entsteht die eigentliche Entscheidung „Parieren oder Ausweichen".
- **Game Feel / „Juice":** Hit-Stop (40–80 ms), Kamera-Ruck, Trefferfunken, Steine-Splitter, Sound-Layering. Wird ab Phase 2 mitgebaut, nicht in Phase 8.
- **Haltung/Schild-Brechen** als einfache zweite Leiste bei Schildträgern und Bossen (macht den schweren Angriff taktisch sinnvoll, wie im Konzept gewünscht).

### K5 – Fehlende technische Bausteine

| Fehlt im Konzept | Warum nötig | Lösung |
|---|---|---|
| **Wegfindung / Navmesh** | Gegner müssen um Mauern laufen, flankieren, suchen | `recast-navigation-js` (Navmesh aus Level-Geometrie) |
| **Level-Editor-Workflow** | Kletterkanten, Spawns, Patrouillen, Verstecke müssen irgendwo platziert werden | Blender → glTF mit Custom Properties (Marker-Objekte) + eigene JSON-Daten |
| **Asset-Pipeline / Downloadgröße** | Browser lädt alles übers Netz | glTF-Transform, Meshopt, KTX2; Budget: Erststart < 25 MB |
| **Test- & Debug-Werkzeuge** | KI-gestützte Entwicklung braucht schnelle Rückmeldung | Vitest für Logik, Playwright-Smoke-Test, Debug-Overlay (Hitboxen, Sichtkegel, Navmesh) |
| **Speicherstand-Versionierung** | Jedes Update bricht sonst alte Saves | Versionsnummer + Migrationsfunktionen |
| **Audio** | taucht erst in Phase 8 auf | Howler.js oder WebAudio, Trefferklänge ab Phase 2 |
| **Barrierefreiheit** | Seltenheit nur über Farbe ist für Farbenblinde unlesbar | Farbe + Symbol, Tastenbelegung, Schwierigkeitsgrade, Untertitelgröße |
| **Onboarding** | Parieren/Ausweichen müssen gelernt werden | Prolog-Strand mit geführtem Tutorial |
| **Datenvalidierung** | JSON-Fehler sonst erst zur Laufzeit | Zod-Schemas für alle Definitionen |

### K6 – Umfang und Zeitplan sind zu optimistisch

**Problem:** Die Phasensumme ergibt 21–40 Wochen bei Vollzeit. „MVP in 2–4 Monaten" enthält Kampf, Stealth, KI, Insel, Klettern, Dungeon, RPG, Quests und Speichern – das ist realistisch eher 4–6 Monate für eine Person mit KI-Unterstützung.

**Änderung:**
- MVP wird in zwei Stufen geteilt: **Kampf-Arena (Meilenstein A)** → **Vertical Slice „Strand von Kalos" (Meilenstein B, ca. 400 × 400 m)**.
- Hauptinsel für Version 1.0 von 1,5 × 1,5 km auf ca. **1 × 1 km** reduziert, dafür dichter. Klötzchenwelt wirkt im Maßstab ohnehin größer.
- Jede Phase hat ein **Abbruch-/Weiter-Kriterium** (PLAN.md).

---

## 3. Weitere Verbesserungen (kleiner)

1. **Attribute vs. Talentbäume entwirrt.** Im Konzept heißen Attribute und Bäume gleich (Krieger/Jäger/Assassine). Neu: Werte kommen aus Ausrüstung + Level; Bäume schalten *Fähigkeiten* frei.
2. **Kein hartes Level-Gating.** Gegner, die 5 Level höher sind und Attentate ignorieren, zerstören das Schleichspiel. Neu: Regionen haben Zielstufen, Attentate bleiben gegen normale Gegner immer tödlich, nur Elite/Bosse nehmen Teilschaden.
3. **Söldner werden zu „Kopfgeldjägern" mit eigener Identität** (Mythologie-Bezug: von einer Gottheit gesandte Champions). Erste einfache Version bereits nach MVP möglich, weil sie auf vorhandener KI aufbaut.
4. **Insel „Mykonos" umbenannt** – reale Orte in einer fiktiven Welt verwirren. Neue Namen: Asteria, Thalassa, **Kerberos-Fels** (Arbeitstitel).
5. **Spielzeit-Ziele ergänzt:** MVP 45–60 min, Version 1.0 8–12 Stunden.
6. **Speicherkonzept:** Autosave an Lagerfeuern/Aussichtspunkten + manueller Slot.
7. **Machbarkeits-Punktwerte (95/100 usw.) entfernt** – sie suggerieren Genauigkeit, die es nicht gibt. Ersetzt durch Risikoregister mit Gegenmaßnahmen und Prüfzeitpunkt.
8. **KI-Entwicklungsorganisation übernommen und konkretisiert:** CLAUDE.md mit Regeln, je System eine Spezifikation unter `docs/specs/`, DEVELOPMENT_STATUS.md als lebendes Dokument.

---

## 4. Offene Entscheidungen (für den Projektverantwortlichen)

| # | Frage | Empfehlung |
|---|---|---|
| E1 | Klötzchen-Look (Steinwelt + Steckfiguren) oder glatter Spielzeug-Look (Figuren rund, Welt modelliert)? | Klötzchen-Look (K2) |
| E2 | Endgültiger Titel | Vor Veröffentlichung entscheiden; bis dahin „Die verlorenen Inseln" |
| E3 | Gamepad ab MVP? | Ja, kostet ca. 2 Tage |
| E4 | Sprache des Spiels | Deutsch + Englisch über i18n-Dateien von Anfang an |
| E5 | Veröffentlichung | Statisches Hosting (z. B. itch.io / eigene Domain), keine Server-Logik |
