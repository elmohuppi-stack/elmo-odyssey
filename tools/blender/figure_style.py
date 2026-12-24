"""Farben und Ausstattung je Figur. Die Umgebungsvariable FIGUR wählt aus (Standard: hero).

Die Farben entsprechen den Outfits in `src/data/look.json`, damit Waffen und Umhang passen.
"""
import os

HERO = dict(skin="#d08a5e", tunic="#a81a1c", collar="#b8201f", hem="#8f1416", shorts="#7c1214", armor="#b58a45",
            rim="#cba052", leather="#5d3421", leather_edge="#7d4a2c", boot="#5a3220", sole="#3a2015",
            hair="#35241c", brow="#2a1a13", helmet=None, crest=None, beard=True, hair_show=True, greaves=True,
            grim=False, greek_beard=True)

GUARD = dict(HERO, skin="#c98a63", tunic="#2f5d86", collar="#376993", hem="#24486a", shorts="#1f3d5c",
             armor="#8c97a3", rim="#c9ccd2", leather="#2f3442", leather_edge="#4a5266", boot="#2b2420",
             sole="#1c1714", greek_beard=False, beard=False, hair_show=False, greaves=False, grim=True)

VARIANTS = {
    "hero": HERO,
    "soldier": dict(GUARD, helmet="quer", crest="#1f3d63"),
    "captain": dict(GUARD, helmet="lang", crest="#d9d2c0", greaves=True, beard=True, hair="#4a4440", brow="#35302c"),
    "heavy": dict(GUARD, tunic="#4b5a2f", collar="#566836", hem="#3a4624", shorts="#323c20", armor="#62666c",
                  rim="#8a6a3a", leather="#3b3128", leather_edge="#5c4a36", boot="#241d18", helmet="glatt",
                  crest="#3a3a30", beard=True, greaves=True, hair="#3a2a1e", brow="#2c2016"),
}

NAME = os.environ.get("FIGUR", "hero")
STYLE = VARIANTS[NAME]
