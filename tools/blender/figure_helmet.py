"""Helme der Wachen: Kalotte mit Wangenklappen und Nackenschutz, je nach Rang mit Kamm."""
import numpy as np

from figure_sdf import bead, cap, ell, make, smax, smin
from figure_style import STYLE

CENTER, RADII = (0, 0.014, 1.674), (0.137, 0.146, 0.134)
BOX = ((-0.21, -0.22, 1.50), (0.21, 0.24, 1.92))


def dome(p):
    return ell(p, CENTER, RADII)


def edge(p):
    """Unterkante: vorn über den Brauen, seitlich und hinten tiefer. Positiv = weg."""
    y = p[:, 1]
    height = np.interp(y, [-0.08, -0.02, 0.05, 0.12], [1.682, 1.640, 1.600, 1.585])
    return height - p[:, 2]


def shell(p):
    hollow = np.abs(dome(p)) - 0.006
    return smax(hollow, edge(p), 0.006)


def rim(p):
    return bead(dome(p) - 0.003, edge(p), 0.0085)


def cheeks(p):
    """Wangenklappen: gewölbte Platten vor den Ohren."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)
    plate = np.abs(ell(q, (0, -0.005, 1.610), (0.134, 0.138, 0.150))) - 0.005
    flat = np.hypot((q[:, 1] + 0.038) / 0.040, (q[:, 2] - 1.585) / 0.072) - 1
    return smax(smax(plate, flat * 0.04, 0.004), 0.085 - q[:, 0], 0.01)


def guard_nose(p):
    return smin(cap(p, (0, -0.135, 1.70), (0, -0.152, 1.605), 0.012, 0.008),
                ell(p, (0, -0.128, 1.695), (0.030, 0.014, 0.012)), 0.01)


def crest(p, across):
    """Bürste auf dem Helm: längs (vorn nach hinten) oder quer (Ohr zu Ohr)."""
    along, side = (p[:, 0], p[:, 1] - 0.02) if across else (p[:, 1], p[:, 0])
    d = dome(p)
    height = 0.062 + 0.004 * np.sin(along * 330)
    fin = smax(smax(d - height, 0.001 - d, 0.008), np.abs(side) - 0.018, 0.012)
    return smax(fin, 1.705 - p[:, 2] + (0 if across else 0.5 * np.clip(-p[:, 1] - 0.06, 0, 1)), 0.01)


def helmet():
    kind, metal, gold = STYLE["helmet"], STYLE["armor"], STYLE["rim"]
    make("head", "helm", shell, *BOX, metal, voxel=0.0028, tris=2400, metal=True, rough=0.42, ao=0.012)
    make("head", "helmrand", rim, *BOX, gold, voxel=0.0024, tris=1200, metal=True, rough=0.38, ao=0)
    make("head", "wangen", cheeks, *BOX, metal, voxel=0.0025, tris=800, metal=True, rough=0.42, ao=0.01)
    if kind == "glatt":
        make("head", "nasenschutz", guard_nose, *BOX, gold, voxel=0.002, tris=400, metal=True, rough=0.4, ao=0)
        make("head", "knauf", lambda p: ell(p, (0, 0.014, 1.815), (0.022, 0.022, 0.016)), *BOX, gold, voxel=0.002,
             tris=200, metal=True, rough=0.4, ao=0)
        return
    make("head", "kamm", lambda p: crest(p, kind == "quer"), *BOX, STYLE["crest"], voxel=0.0028, tris=1800, ao=0.012)
