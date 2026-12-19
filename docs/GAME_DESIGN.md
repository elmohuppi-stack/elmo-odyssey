# Game Design Document – Pelagos

Version 1.1 (überarbeitet aus Konzept 1.0, siehe [REVIEW.md](REVIEW.md)) · Stand 19.12.2026

**Genre:** Open-World-Action-RPG mit Stealth- und Erkundungselementen
**Perspektive:** Third Person · **Plattform:** Desktop-Browser, Tastatur/Maus und Gamepad
**Stil:** Klötzchen-Spielzeugwelt, antikes Griechenland, Mythologie

> Werte in diesem Dokument sind Startwerte für das Balancing. Die verbindlichen Zahlen stehen in `src/data/*.json`.

---

## 1. Welt und Setting

### 1.1 Die Inseln

| Insel | Größe (V1.0) | Rolle | Inhalte |
|---|---|---|---|
| **Kalos-Strand** (Prolog, Teil von Asteria) | ca. 400 × 400 m | Tutorial + Vertical Slice | Fischerdorf, Wachposten, Aussichtspunkt, Höhle mit Mini-Boss |
| **Asteria** (Hauptinsel) | ca. 1 × 1 km | Hauptkonflikt Sparta ↔ Athen | Hafenstadt (ca. 200 × 200 m), 2 Dörfer, spartanische Festung, athenisches Lager, Banditenschlucht, Olivenhaine, Tempelanlage, Gebirge mit Höhlen |
| **Thalassa** | ca. 500 × 500 m | Piraten & Meer | Fischerdorf, Piratenversteck, versunkener Tempel, Schiffswrack, Schatzkammer |
| **Kerberos-Fels** | ca. 600 × 600 m | Mythos & Endspiel | Gebirge, Kultstätte, Höhlensystem, mythologischer Endboss, legendäre Ausrüstung |

Nur begehbare Fläche zählt. Ziel-Dichte: **alle 60–90 Sekunden Laufzeit ein Ort von Interesse.**

### 1.2 Baustein-Prinzip

- Gebäude, Mauern, Felsen und Requisiten bestehen aus einem festen **Baustein-Set** (ca. 40 Grundteile: Quader in Rastermaßen, Säulen, Dachziegel, Bögen, Treppen, Pflanzenteile).
- Raster: 1 Einheit = 0,4 m Breite, 0,48 m Höhe (eigenes Maß, kein Fremdmaß).
- Gelände (Hügel, Strände) ist ein gestuftes Höhenfeld mit Klötzchen-Kanten, keine glatte Fläche.
- **Zerstörbar** sind nur markierte Objekte: Holztore, Kisten, Amphoren, rissige Wände, Barrikaden. Sie zerfallen in einzelne Steine (Physik nur für wenige Sekunden, danach ausblenden).

### 1.3 Fraktionen

| Fraktion | Farbe | Rolle |
|---|---|---|
| Sparta | Rot/Bronze | Militärisch, Festungen, schwere Kämpfer |
| Athen | Blau/Weiß | Handel, Häfen, Bogenschützen |
| Banditen / Piraten | Braun/Schwarz | Unabhängig, feindlich |
| Der Kult der Leeren Maske | Violett/Gold | Geheim, Hauptgegner der Geschichte |
| Händler / Dorfbewohner | Pastell | Neutral |

Spielzeugfarben machen Fraktionen auf einen Blick erkennbar – wichtig für Lesbarkeit im Kampf.

### 1.4 Reisen

- Zu Fuß, schwimmen, tauchen, klettern.
- **Schiff:** Hafen betreten → kurze, frei steuerbare Fahrt in einer begrenzten Meereszone → anlegen. In Meilenstein B nur als Übergangssequenz.
- **Schnellreise** zu aktivierten Aussichtspunkten und Häfen.
- Neue Inseln werden immer zuerst per Schiff erreicht.

---

## 2. Spielfigur

### 2.1 Die Klötzchenfigur

- Starre Teile in Hierarchie: Kopf, Helm/Haar, Torso, 2 Arme, 2 Hände, Hüfte, 2 Beine, Accessoire-Slots (Umhang, Schild, Rücken).
- **Keine Skin-Deformation.** Animation = Rotation von ca. 10 Gelenken + Wurzelbewegung.
- Gesichter als austauschbare Texturen (Ausdrücke: neutral, entschlossen, schmerzverzerrt, grinsend).
- Ausrüstung tauscht sichtbare Teile direkt aus (Helm, Brustplatte, Beinschienen, Armschienen, Waffe, Schild).
- Alle Menschen nutzen dieselbe Basis → viele NPCs mit wenig Aufwand.

### 2.2 Bewegungszustände

`Idle · Walk · Run · Sprint · Crouch · Sneak · Jump · Fall · Land · Swim · Dive · Climb · Ledge-Hang · Dodge · Attack · Block · Parry · Stagger · Knockdown · Dead`

Jeder Zustand legt fest, **welche Übergänge** erlaubt sind und ab welchem Zeitpunkt (Cancel-Fenster). Beispiel: Ein leichter Angriff kann ab 60 % der Animation in Ausweichen abgebrochen werden, ein schwerer Angriff erst nach dem Treffer-Frame.

---

## 3. Steuerung

### 3.1 Prinzipien
- Jede Kernaktion hat eine eigene Taste – keine Doppelbelegung von Kampfaktionen.
- Alle Tasten frei belegbar; Gamepad von Anfang an.

### 3.2 Belegung

| Aktion | Tastatur/Maus | Gamepad (Xbox-Layout) |
|---|---|---|
| Bewegen | W A S D | Linker Stick |
| Kamera | Maus | Rechter Stick |
| Leichter Angriff | Linke Maustaste | RB |
| Schwerer Angriff (halten = aufladen) | Rechte Maustaste | RT |
| Parieren (tippen) / Blocken (halten) | Q | LB |
| Ausweichen / Rolle | Leertaste (im Kampf) | B |
| Springen / Klettern | Leertaste (außerhalb Kampf) | A |
| Sprinten | Shift (halten) | Linker Stick drücken |
| Ducken / Schleichen | C oder Strg | B (außerhalb Kampf) |
| Interagieren / Attentat | E | X |
| Ziel anvisieren / wechseln | Mittlere Maustaste / Mausrad | Rechter Stick drücken / Stick schnippen |
| Fähigkeiten 1–4 | 1 2 3 4 | LT + A/B/X/Y |
| Bogen ziehen / schießen | Tab umschalten, dann RMB zielen + LMB schießen | LT zielen + RT schießen |
| Heiltrank | H | Steuerkreuz ↑ |
| Karte · Inventar · Menü | M · I · Esc | View · Menu |

**Leertaste kontextabhängig:** Im Kampfmodus (Gegner im Lock-on oder in < 8 m im Alarmzustand) wird Leertaste zu Ausweichen. Außerhalb Springen. Im Menü einstellbar auf getrennte Taste (z. B. Alt = Ausweichen).

### 3.3 Kamera
- Third Person, Schulterperspektive, Abstand 4–6 m.
- **Soft-Lock:** Kamera und Angriffe richten sich auf das anvisierte Ziel aus, die Figur bleibt frei beweglich.
- Kollisionsvermeidung über Spherecast; in engen Räumen automatisch näher.
- Eigene Kameramodi: Erkundung, Kampf (mehr Abstand, Gegnergruppe im Bild), Klettern (seitlich-unten), Schiff, Attentat (kurzer Schnitt).

---

## 4. Kampfsystem – das Herzstück

### 4.1 Grundregeln
- Kein Ausdauerbalken. Ressourcen sind **Leben** und **Adrenalin**.
- Jede Aktion hat: Vorlauf (Windup) → aktiver Trefferzeitraum (Hitbox an) → Nachlauf (Recovery) + Cancel-Fenster.
- Treffer lösen **Hit-Stop** (40–80 ms), Kamera-Ruck, Funken und Klang aus.

### 4.2 Angriffe

| Angriff | Eigenschaft | Taktischer Zweck |
|---|---|---|
| Leichter Angriff | Schnell, Kombo bis 4 Schläge | Schnelle Gegner, Druck aufbauen |
| Schwerer Angriff | Langsam, viel Haltungsschaden | Schilde und Haltung brechen |
| Aufgeladener Angriff | Halten 0,8 s, Rückstoß | Gruppen auseinandertreiben, Tore zerschlagen |
| Sprungangriff | Aus Sprung/Fall | Überraschung, Höhenvorteil |
| Konter | Nach Parade, 2,5× Schaden | Belohnung für Timing |
| Fähigkeit | Kostet Adrenalin | Spezialsituationen |

### 4.3 Ausweichen
- Richtungsabhängig (vor/zurück/links/rechts), ca. 4 m.
- **Unverwundbar 0,2 s** (12 Frames bei 60 Hz), Gesamtdauer 0,5 s.
- **Perfektes Ausweichen** (in letzten 0,15 s vor Treffer): kurze Zeitlupe 0,8 s.

### 4.4 Parieren und Blocken
- **Parieren:** Q tippen, Fenster 0,18 s vor Treffer (Startwert, im Spiel einstellbar je Schwierigkeitsgrad).
  - Erfolg: Gegner taumelt 1,2 s, Konterfenster, +Adrenalin, Klack-Sound, Funkenring.
- **Blocken:** Q halten mit Schild – reduziert Schaden um 70 %, kostet Haltung.
- **Angriffs-Telegrafie:**
  - Weißes Aufblitzen = parierbar.
  - **Rotes Leuchten = nicht parierbar → ausweichen.**
  - Gelber Ring am Boden = Flächenangriff.

### 4.5 Haltung (Stance)
- Schildträger, schwere Kämpfer, Kommandanten und Bosse haben eine Haltungsleiste unter der Lebensleiste.
- Schwere Angriffe und Konter senken sie stark; voll gebrochen = Gegner 2 s wehrlos (Ziel für Finisher).

### 4.6 Adrenalin und Fähigkeiten
Adrenalin: 4 Segmente. Aufgeladen durch Treffer, Paraden, perfektes Ausweichen, Kills.

| Fähigkeit (eigener Name) | Baum | Kosten | Wirkung |
|---|---|---|---|
| **Stierstoß** | Krieger | 1 | Frontaler Tritt, Gegner fliegt zurück (über Kanten = Absturz) |
| **Zorn des Ares** | Krieger | 2 | 5-Schlag-Kombo, bricht Haltung |
| **Hermes-Hieb** | Assassine | 1 | Teleport-Sprint zum Ziel + Stich |
| **Wirbel der Winde** | Krieger | 2 | Flächenangriff, stößt alle in 4 m weg |
| **Artemis' Salve** | Jäger | 2 | 3 Pfeile gleichzeitig |
| **Hades' Schleier** | Assassine | 2 | 5 s unsichtbar für Gegner außerhalb Nahkampf |

MVP: Stierstoß + Wirbel der Winde. V1.0: 12 Fähigkeiten, 4 ausgerüstet.

### 4.7 Waffen

| Klasse | Tempo | Reichweite | Besonderheit |
|---|---|---|---|
| Schwert (+ Schild) | mittel | 2,0 m | Blocken möglich, ausgewogen |
| Speer | langsam | 3,2 m | Durchstoß trifft 2 Gegner in Linie |
| Dolche (zwei) | schnell | 1,4 m | Kombo-Bonus, höhere Krit-Chance |
| Keule/Hammer | sehr langsam | 2,2 m | Hoher Haltungsschaden, zerschlägt Wände |
| Bogen | – | 40 m | Kopftreffer ×2, Pfeiltypen (normal, Feuer, Lärm) |

MVP: Schwert + Schild, Bogen ab Meilenstein B.

### 4.8 Treffererkennung
Zeitgesteuerte Hitbox-Volumen (Kapseln/Boxen) an der Waffe, aktiv nur im Trefferzeitraum. Jeder Gegner kann pro Angriff nur einmal getroffen werden (Trefferliste je Angriffs-ID). Siehe [BAU.md](BAU.md) §5.

### 4.9 Schwierigkeitsgrade
Leicht / Normal / Schwer: verändern Paradefenster, Gegnerschaden, Anzahl gleichzeitiger Angreifer im Combat Director.

---

## 5. Gegner und KI

### 5.1 Gegnertypen

| Typ | Waffe | Verhalten | Ab |
|---|---|---|---|
| **Soldat** | Schwert + Schild | Direkt, blockt, pariert gelegentlich | Arena |
| **Bogenschütze** | Bogen | Hält Abstand, sucht Erhöhung, weicht zurück | Arena |
| **Schwerer Kämpfer** | Hammer | Langsam, rote Angriffe, nicht unterbrechbar (Super Armor) | Arena |
| **Assassine** | Dolche | Flankiert, greift von hinten an, weicht aus | V1.0 |
| **Kommandant** | wechselnd | 3 Angriffsmuster, ruft Verstärkung, stärkt Verbündete | Slice |
| **Wildtier** (Wolf, Eber) | – | Rudelangriffe | Slice |
| **Mythische Kreatur** (Boss) | – | Phasen, Arenamechanik | Slice (Mini-Boss) |

### 5.2 KI-Zustände
`Idle/Patrol → Suspicious → Search → Alert → Combat → (Flee) → Dead`, zusätzlich `Stunned` und `Return` (zurück zum Posten). Übergänge siehe [BAU.md](BAU.md) §6.

### 5.3 Combat Director
- Vergibt **Angriffs-Tokens**: Standard max. 2 gleichzeitige Nahkampfangreifer, 1 Fernkämpfer.
- Andere Gegner umkreisen, flankieren, drohen, warten.
- Berücksichtigt Distanz, Sichtlinie, Gegnertyp, Zeit seit letztem Angriff, Spielerleben.
- **Absichtliche Fehler:** 10–20 % verzögerte Reaktionen, gelegentlich falsche Seite beim Flankieren.

### 5.4 Wahrnehmung
- **Sicht:** Kegel 110°, Reichweite 20 m (Tag) / 12 m (Nacht), Raycast-Sichtlinie. Ducken halbiert Reichweite, Gras/Heu blendet aus.
- **Erkennungsleiste** über dem Gegner (weiß → gelb → rot), füllt sich je nach Distanz und Licht.
- **Geräusche** als Ereignisse mit Position + Radius: Sprint 12 m, Landung 8 m, Kampf 25 m, geworfener Stein 10 m am Aufschlagort, zerbrechende Kisten 15 m.

---

## 6. Schleichen und Attentate

- Ducken, Schleichen, Verstecke (Gras, Heu, Vorhänge), Ablenkung (Stein werfen, Lärmpfeil), Gegner pfeifend anlocken.
- **Attentat** von hinten, von oben oder aus Verstecken. Normale Gegner: immer tödlich. Elite/Kommandant: 60 % Lebensschaden. Bosse: nicht möglich.
- Besiegte Gegner zerfallen in Teile – „Leichen verstecken" entfällt, stattdessen bleibt ein **Helm liegen**, den Patrouillen finden können (→ Suspicious). Spart Tragen-Animation, passt zum Stil.
- **Alarm:** Gegner ruft → Signalhorn (kann vorher zerstört werden) → Verstärkung aus der Kaserne → Suche → nach 45 s ohne Sicht Rückkehr zu Posten mit erhöhter Wachsamkeit.
- Alarm wirkt nur innerhalb des Standorts.

---

## 7. Erkundung

### 7.1 Klettern
- Kletterbar sind **markierte** Flächen/Kanten (im Editor gesetzt). Gut sichtbar durch Stilmittel: Efeu, hervorstehende Steine, helle Kanten.
- Funktionen: Kante greifen, seitlich hangeln, hochziehen, abspringen, von oben fallen lassen.
- Kein Ausdauerlimit in V1.0.

### 7.2 Aussichtspunkte
Hochklettern → Synchronisierungs-Kamerafahrt → Kartenbereich aufgedeckt, Orte als „?" markiert, Schnellreisepunkt, EP. Ein **Adler-Begleiter (Aetos)** kann ab V1.0 Gegner markieren.

### 7.3 Orte von Interesse

| Ort | Inhalt |
|---|---|
| Höhle | Gegner, Truhe, kleines Rätsel |
| Tempel | Mechanismus-Rätsel, Boss oder Relikt |
| Festung | Kommandant, Haupttruhe, Kontrolle der Region |
| Schiffswrack | Tauchgang, Schatz |
| Ruine | Druckplatten, Steine schieben |
| Dorf | Händler, Quests, Schmied |
| Lagerfeuer | Speichern, Heilen, Zeit vorspulen |

### 7.4 Schwimmen und Tauchen
Luftvorrat 30 s, Luftblasen-Pflanzen als Nachfüllpunkte. Gefahren: Haie (einfaches Patrouillen-Verhalten).

---

## 8. Rollenspiel

### 8.1 Level
- Max. Level 20. EP aus Quests, Entdeckungen, Kämpfen, Festungen.
- Pro Level: +Lebenspunkte, 1 Fähigkeitspunkt.
- **Regionsstufen** statt harter Sperren: Gegner einer Region haben feste Stufen; Unterschied > 3 Level macht Kämpfe deutlich schwerer, aber Attentate gegen normale Gegner bleiben tödlich.

### 8.2 Werte (aus Ausrüstung + Level)

| Wert | Wirkung |
|---|---|
| Leben | Maximale Lebenspunkte |
| Nahkampf | Schaden Nahkampf |
| Fernkampf | Schaden Bogen |
| Heimlichkeit | Attentatsschaden, Erkennungszeit |
| Rüstung | Schadensreduktion |
| Krit-Chance / Krit-Schaden | Kritische Treffer |

### 8.3 Fähigkeitsbäume
Drei Bäume – **Krieger, Jäger, Assassine** – je 10–12 Knoten (aktive Fähigkeiten + passive Boni). Frei kombinierbar, keine Klassen.

### 8.4 Ausrüstung
- Slots: Kopf, Brust, Arme, Beine, Hauptwaffe, Schild/Zweitwaffe, Bogen.
- Seltenheit mit **Farbe + Symbol**: Gewöhnlich (grau, ●), Selten (blau, ◆), Episch (violett, ★), Legendär (gold, ♛).
- Legendäre Sets (3 Teile) mit Setbonus und eigenem Aussehen.
- Schmied: Verbessern mit Materialien (Holz, Bronze, Eisen, Mythenscherben).
- **Schnellvergleich** beim Aufheben (grüner/roter Pfeil), „Alles schlechtere verkaufen"-Knopf.
- Heiltränke: 3–5, an Lagerfeuern auffüllen.

---

## 9. Fraktionen, Kontrolle, Kopfgeldjäger

### 9.1 Regionale Kontrolle
Jede Region hat einen Kontrollwert (0–100) für ihre Besatzungsfraktion. Senkbar durch: Vorräte zerstören, Kommandanten ausschalten, Gefangene befreien, Dokumente stehlen, Patrouillen besiegen. Bei < 30: **Eroberungsschlacht** (V1.0) – max. 12 + 12 Kämpfer, Ziel: Fahnenträger/Kommandant besiegen. Ergebnis ändert Händler, Patrouillen und Quests der Region.

### 9.2 Kopfgeldjäger („Auserwählte der Götter")
- Verbrechen erhöhen eine **Kopfgeldstufe 0–5** (Angriff auf Patrouillen, Diebstahl, Mord an Zivilisten).
- Ab Stufe 2 jagen benannte Champions den Spieler (vorgefertigte Kombinationen aus Waffe, Schwäche, Eigenschaft, z. B. „Brennt", „Immun gegen Fernkampf").
- Kopfgeld senken: bezahlen, Auftraggeber ausschalten, Champion besiegen.
- Rangliste mit 10 Champions (V1.0), besiegte Champions geben einzigartige Beute.

---

## 10. Geschichte und Quests

### 10.1 Handlung (3 Akte)
1. **Gestrandet (Kalos-Strand):** Nikos wird angespült, hilft dem Fischerdorf, besiegt den Banditenführer und findet eine zerbrochene Maske – Zeichen des Kults.
2. **Zwischen den Fronten (Asteria):** Aufträge für Sparta und Athen; Nikos entdeckt, dass der Kult beide Seiten aufhetzt, um eine alte Kultstätte freizulegen.
3. **Das Erwachen (Thalassa, Kerberos-Fels):** Der Kult weckt eine uralte Kreatur. Nikos muss Relikte sammeln, die Kultführer demaskieren und die Kreatur stoppen.

Ton: ernste Abenteuergeschichte, leicht erzählt; Humor durch Figuren, Animationen und Details, nicht durch Parodie.

### 10.2 Questtypen
Hauptquest · Kampf · Infiltration · Suche · Erkundung · Sammeln · Fraktion · Boss · Kopfgeld.

### 10.3 Entscheidungen
Wenige, klare Entscheidungen mit sichtbaren Folgen (2–3 pro Insel): Sparta oder Athen helfen, Gegner verschonen, Relikt zurückgeben, Gefangene befreien. Folgen: andere Händler, Fraktionskontrolle, Questverläufe, Begleiter-Auftritte, Endsequenz-Variante.

### 10.4 Dialoge
Textboxen mit Porträt, max. 3 Antwortoptionen, keine Sprachausgabe; Figuren „brabbeln" in Silben-Sounds (Stilmittel).

---

## 11. Gameplay-Schleifen

- **Sekundenschleife:** Angreifen → Lesen → Parieren/Ausweichen → Kontern.
- **Minutenschleife:** Ort entdecken → Vorgehen wählen (Kampf/Stealth/Rätsel) → Beute → ausrüsten.
- **Stundenschleife:** Region befreien → neue Händler/Quests → stärkere Region/neue Insel → Boss.

Jede abgeschlossene Festung verändert sichtbar etwas: Flagge wechselt, Händler erscheint, Straße wird sicher, Quest wird frei.

---

## 12. Benutzeroberfläche

### 12.1 HUD (minimal)
- Oben: Kompass mit Questmarkern.
- Oben links: Leben, Adrenalin-Segmente, Kopfgeldstufe.
- Unten rechts: Fähigkeiten 1–4, Tränke, Pfeile.
- Links: aktive Quest (ausblendbar).
- Über Gegnern: Leben, Haltung, Erkennungsleiste, Level.
- Kontextabhängige Interaktionshinweise.

### 12.2 Menüs (HTML/CSS)
Inventar/Ausrüstung · Fähigkeiten · Karte · Quests · Händler/Schmied · Einstellungen (Grafik, Steuerung, Barrierefreiheit, Sprache) · Speichern/Laden.

### 12.3 Barrierefreiheit
Tasten frei belegbar, Untertitelgröße, Farbenblind-Modus, Kamerawackeln abschaltbar, Schwierigkeit jederzeit änderbar, Option „Paradefenster verlängern".

---

## 13. Audio
- Trefferklänge geschichtet (Klack + Material + Stimme).
- Musik: ruhige Erkundungsmotive, dynamischer Kampflayer, eigene Boss-Themen.
- Umgebung: Wellen, Zikaden, Wind, Marktplatz.
- Lizenz: nur eigene oder klar lizenzierte (CC0/gekaufte) Sounds, in `ASSETS_LICENSES.md` dokumentiert.

---

## 14. Umfang je Meilenstein

| Inhalt | A: Arena | B: Vertical Slice | V1.0 |
|---|---|---|---|
| Fläche | 40 × 40 m | Kalos-Strand 400 × 400 m | 3 Inseln + Prolog |
| Gegnertypen | 3 | 5 + Mini-Boss | 7 + 4 Bosse |
| Fähigkeiten | 2 | 4 | 12 |
| Waffen | Schwert/Schild | + Bogen | 5 Klassen |
| Quests | – | 4–5 | 1 Haupt- + 25–35 Nebenquests |
| Spielzeit | 10 min | 45–60 min | 8–12 h |
| System | Kampf, KI, Kamera | + Stealth, Klettern, Inventar, Level, Speichern, Karte | + Schiff, Fraktionen, Kopfgeld, Tauchen, Schmied |
