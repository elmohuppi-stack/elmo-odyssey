"""Kopf, Gesicht, Bart und Haare der Figur."""
import math

import numpy as np

from figure_body import SKIN
from figure_helmet import helmet
from figure_sdf import bead, blend, cap, chain, chain2d, ell, make, rgb, smax, smin
from figure_style import STYLE

HAIR, BROW = STYLE["hair"], STYLE["brow"]
# Brauen: freundlich gewölbt oder innen heruntergezogen (Punkte: x, z, Breite)
BROWS = ([(0.020, 1.6440, 0.0088), (0.044, 1.6540, 0.0100), (0.068, 1.6610, 0.0090), (0.089, 1.6560, 0.0045)]
         if STYLE["grim"] else
         [(0.022, 1.6535, 0.0082), (0.044, 1.6572, 0.0096), (0.068, 1.6566, 0.0088), (0.089, 1.6490, 0.0045)])
EYE = (0.0475, -0.0835, 1.618)
EYE_R = 0.0300
BOX = ((-0.17, -0.18, 1.38), (0.17, 0.18, 1.86))


# Untere Gesichtshälfte gestaucht: unterhalb von SHORT_Z zählt jede Höhe nur noch mit SHORT
SHORT_Z, SHORT = 1.575, 0.85


def shortened(field):
    """Kinn, Mund und Bart näher an die Nase rücken."""
    def warped(p):
        q = p.copy()
        q[:, 2] = np.where(p[:, 2] < SHORT_Z, SHORT_Z + (p[:, 2] - SHORT_Z) / SHORT, p[:, 2])
        return field(q)
    return warped


def mirror(p):
    return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)


def skull(p):
    """Kopfform ohne Augen, Nase und Ohren: Grundlage für Bart, Brauen und Haare."""
    q = mirror(p)
    d = ell(p, (0, 0.014, 1.668), (0.119, 0.126, 0.116))
    d = smin(d, ell(p, (0, -0.030, 1.560), (0.099, 0.086, 0.100)), 0.045)
    d = smin(d, ell(p, (0, -0.052, 1.478), (0.060, 0.058, 0.048)), 0.045)
    return smin(d, ell(q, (0.052, -0.068, 1.568), (0.034, 0.030, 0.029)), 0.035)


def opening(p):
    """Mandelform der Lidöffnung in der Vorderansicht."""
    q = mirror(p)
    u, v = (q[:, 0] - EYE[0]) / 0.0228, (q[:, 2] - EYE[2]) / 0.0150
    v = np.where(v < 0, v * 1.10, v)
    return (np.sqrt(u * u + v * v) - 1) * 0.0150


def lids(p):
    return np.linalg.norm(mirror(p) - np.array(EYE), axis=1) - EYE_R - 0.0032


def face(p):
    q = mirror(p)
    d = skull(p)
    # Brauenbein, Augenhöhlen, Nase
    d = smin(d, chain(q, [(0.012, -0.098, 1.650, 0.014), (0.050, -0.099, 1.660, 0.015), (0.088, -0.070, 1.652, 0.012)]), 0.018)
    d = smax(d, -ell(q, (0.050, -0.132, 1.618), (0.030, 0.024, 0.019)), 0.018)
    nose = chain(p, [(0, -0.100, 1.652, 0.0130), (0, -0.116, 1.615, 0.0135), (0, -0.129, 1.587, 0.0175), (0, -0.131, 1.577, 0.0196)])
    nose = smin(nose, ell(q, (0.0190, -0.118, 1.573), (0.0128, 0.0150, 0.0120)), 0.010)
    d = smin(d, nose, 0.014)
    d = smin(d, lids(p), 0.007)
    d = smax(d, -np.maximum(opening(p), p[:, 1] + 0.080), 0.0025)
    # Lachfalte und Ohren
    d = smax(d, -chain(q, [(0.034, -0.131, 1.572, 0.004), (0.052, -0.124, 1.548, 0.004)]), 0.018)
    turn = np.array([[0.94, -0.34, 0], [0.34, 0.94, 0], [0, 0, 1]])
    ear = ell(q, (0.124, 0.016, 1.606), (0.013, 0.027, 0.038), turn)
    ear = smax(ear, -ell(q, (0.139, 0.008, 1.610), (0.010, 0.016, 0.025), turn), 0.008)
    return smin(d, ear, 0.010)


def skin_tint(p, base):
    """Wangen, Nase und Ohren etwas röter."""
    q = mirror(p)
    red = rgb("#c4553a")
    amount = np.zeros(len(p))
    for center, radius, strength in (((0.066, -0.100, 1.572), 0.034, 0.28), ((0, -0.150, 1.576), 0.026, 0.30),
                                     ((0.130, 0.010, 1.606), 0.034, 0.32)):
        distance = np.linalg.norm(q - np.array(center), axis=1) / radius
        amount = np.maximum(amount, strength * np.exp(-distance ** 2))
    return base + (red - base) * amount[:, None]


def eyes():
    for side, s in (("l", 1), ("r", -1)):
        c = np.array([EYE[0] * s, EYE[1], EYE[2]])
        # Blick geradeaus, minimal zur Mitte
        gaze = c + np.array([-0.0020 * s, 0, 0.0004])
        low, high = c - 0.034, c + 0.034
        high = high * np.array([1, 0, 1]) + np.array([0, c[1], 0])

        def disc(radius, lift):
            def shape(p):
                flat = np.hypot(p[:, 0] - gaze[0], p[:, 2] - gaze[2]) - radius
                return np.maximum(np.maximum(np.linalg.norm(p - c, axis=1) - EYE_R - lift, flat), p[:, 1] - c[1] + 0.012)
            return shape

        make("head", f"auge-{side}", lambda p: np.linalg.norm(p - c, axis=1) - EYE_R, low, high, "#f3ece2",
             voxel=0.0014, tris=400, ao=0, rough=0.25)
        make("head", f"iris-{side}", disc(0.0156, 0.0006), low, high, "#5a2f16", voxel=0.0009, tris=400, ao=0, rough=0.25)
        make("head", f"pupille-{side}", disc(0.0080, 0.0011), low, high, "#0d0706", voxel=0.0007, tris=300, ao=0, rough=0.2)
        glint = gaze + np.array([0.0045, -math.sqrt(EYE_R ** 2 - 0.0058 ** 2) - 0.0008, 0.0050])
        make("head", f"glanz-{side}", lambda p: ell(p, glint, (0.0038, 0.0016, 0.0038)), glint - 0.006, glint + 0.006,
             "#ffffff", voxel=0.0005, tris=120, ao=0, rough=0.2)

    def lashes(p):
        d = bead(lids(p) - 0.0004, opening(p) - 0.0004, 0.0017)
        return smax(smax(d, EYE[2] + 0.004 - p[:, 2], 0.002), p[:, 1] + 0.075, 0.002)

    make("head", "wimpern", lashes, (-0.09, -0.13, 1.58), (0.09, -0.06, 1.66), BROW, voxel=0.0008, tris=700, ao=0)

    def brows(p):
        q = mirror(p)
        shape = chain2d(q, BROWS)
        d = smax(np.abs(face(p) - 0.0025) - 0.0060, shape, 0.006)
        return smax(d, p[:, 1] + 0.04, 0.004)

    make("head", "brauen", brows, (-0.12, -0.16, 1.62), (0.12, -0.02, 1.70), BROW, voxel=0.0015, tris=900, ao=0)


def strands(p, freq, depth):
    """Feine senkrechte Rillen, die um den Kopf laufen."""
    angle = np.arctan2(p[:, 0], -(p[:, 1] - 0.03))
    wave = angle * freq + 1.3 * np.sin(p[:, 2] * 46 + angle * 3)
    return depth * (1 - np.abs(np.sin(wave)) ** 0.7 * 2)


def curls(p, size, depth):
    """Kleine runde Locken: versetzte Buckel wie bei antiken Köpfen."""
    angle = np.arctan2(p[:, 0], -(p[:, 1] - 0.03))
    u = angle * 0.095 / size
    v = p[:, 2] / size
    u = u + 0.5 * (np.floor(v) % 2)
    du, dv = u - np.floor(u) - 0.5, v - np.floor(v) - 0.5
    bump = np.clip(1 - (du * du + dv * dv) * 3.2, 0, 1)
    swirl = np.sin(np.arctan2(dv, du) + np.hypot(du, dv) * 16)
    return depth * (0.45 - bump * (0.75 + 0.55 * swirl))


def greek_beard():
    """Kurz getrimmter, gelockter Vollbart mit rundem Kinn und schmalem Schnurrbart."""
    def mouth(p):
        q = mirror(p)
        return chain2d(q, [(0, 1.5130, 0.0080), (0.018, 1.5150, 0.0072), (0.033, 1.5225, 0.0038)])

    def region(p):
        """Höhere Wangen frei als beim Vollbart: die Kante läuft schräg vom Ohr zum Mundwinkel."""
        ax = np.abs(p[:, 0])
        depth = np.clip((p[:, 1] + 0.085) / 0.075, 0, 1)
        line = 1.518 + 0.028 * np.clip((ax - 0.030) / 0.055, 0, 1) + 0.108 * depth ** 1.6
        return smax(p[:, 2] - line, p[:, 1] - 0.004 - 0.25 * (p[:, 2] - 1.52), 0.010)

    def trimmed(p):
        chin = np.clip((1.52 - p[:, 2]) / 0.08, 0, 1)
        d = skull(p) - 0.0042 - 0.0036 * chin
        d = smin(d, ell(p, (0, -0.074, 1.470), (0.038, 0.036, 0.026)), 0.022)
        d = smax(d + curls(p, 0.0210, 0.0050), region(p), 0.006)
        d = smax(d, -np.maximum(mouth(p), p[:, 1] + 0.07), 0.006)
        return smax(d, -(skull(p) + 0.016), 0.002)

    def moustache(p):
        q = mirror(p)
        stroke = chain(q, [(0.003, -0.127, 1.5380, 0.0068), (0.020, -0.126, 1.5355, 0.0074), (0.036, -0.116, 1.5265, 0.0056),
                           (0.047, -0.104, 1.5140, 0.0030)])
        return stroke + 0.0006 * np.sin(q[:, 0] * 520 - p[:, 2] * 380)

    box = ((-0.15, -0.17, 1.39), (0.15, 0.06, 1.67))
    make("head", "bart", shortened(trimmed), *box, HAIR, voxel=0.0016, tris=5200, ao=0.008)
    make("head", "schnurrbart", shortened(moustache), (-0.08, -0.16, 1.48), (0.08, -0.07, 1.57), HAIR, voxel=0.0012, tris=900, ao=0.006)


def beard():
    def mouth(p):
        q = mirror(p)
        return chain2d(q, [(0, 1.5130, 0.0068), (0.018, 1.5150, 0.0062), (0.033, 1.5225, 0.0032)])

    def region(p):
        """Bartfläche: unter der Wangenlinie, vor dem Ohr."""
        ax = np.abs(p[:, 0])
        depth = np.clip((p[:, 1] + 0.085) / 0.075, 0, 1)
        line = 1.524 + 0.036 * np.clip((ax - 0.030) / 0.055, 0, 1) + 0.105 * depth ** 1.6
        return smax(p[:, 2] - line, p[:, 1] - 0.004 - 0.25 * (p[:, 2] - 1.52), 0.010)

    def full(p):
        chin = np.clip((1.52 - p[:, 2]) / 0.08, 0, 1)
        d = skull(p) - 0.0080 - 0.0050 * chin
        d = smin(d, ell(p, (0, -0.070, 1.452), (0.044, 0.046, 0.036)), 0.03)
        d = smax(d + strands(p, 13, 0.0018), region(p), 0.010)
        d = smax(d, -np.maximum(mouth(p), p[:, 1] + 0.07), 0.007)
        return smax(d, -(skull(p) + 0.016), 0.002)

    def moustache(p):
        q = mirror(p)
        parts = [chain(q, [(0.004, -0.128, 1.5440, 0.0095), (0.022, -0.128, 1.5420, 0.0110), (0.043, -0.116, 1.5350, 0.0090),
                           (0.063, -0.099, 1.5265, 0.0042)]),
                 chain(q, [(0.000, -0.126, 1.5270, 0.0095), (0.024, -0.123, 1.5295, 0.0088), (0.044, -0.113, 1.5310, 0.0060)])]
        return blend(parts, 0.004) + 0.0007 * np.sin(q[:, 0] * 420 + p[:, 2] * 260)

    box = ((-0.15, -0.17, 1.39), (0.15, 0.06, 1.67))
    make("head", "bart", shortened(full), *box, HAIR, voxel=0.0022, tris=3200, ao=0.010)
    make("head", "schnurrbart", shortened(moustache), (-0.08, -0.16, 1.49), (0.08, -0.07, 1.57), HAIR, voxel=0.0014, tris=1200, ao=0.007)


CORNERS = ([(0, 1.5190, 0.0009), (0.020, 1.5180, 0.0010), (0.034, 1.5135, 0.0009)] if STYLE["grim"]
           else [(0, 1.5180, 0.0007), (0.020, 1.5200, 0.0010), (0.034, 1.5262, 0.0009)])


def mouth_line():
    """Unterlippe und Mundlinie: lächelnd oder bei Wachen mit hängenden Winkeln."""
    def lip(p):
        q = mirror(p)
        shape = chain2d(q, [(0, 1.5135, 0.0054), (0.014, 1.5150, 0.0050), (0.028, 1.5215, 0.0020)])
        return smax(np.abs(skull(p) - 0.001) - 0.0062, np.maximum(shape, p[:, 1] + 0.06), 0.006)

    def smile(p):
        q = mirror(p)
        shape = chain2d(q, CORNERS)
        return np.maximum(np.abs(skull(p) - 0.003) - 0.0045, np.maximum(shape, p[:, 1] + 0.06))

    make("head", "lippe", shortened(lip), (-0.05, -0.16, 1.48), (0.05, -0.05, 1.53), "#b8654f", voxel=0.0011, tris=400, ao=0)
    make("head", "laecheln", shortened(smile), (-0.06, -0.16, 1.49), (0.06, -0.05, 1.54), "#6e3226", voxel=0.0009, tris=400, ao=0)


def lock(azimuth, points):
    """Strähne: Punkte (Drehung, Höhe, Abstand, Radius) auf der Kopfhaut, Winkel in Grad, 0 = vorn."""
    out = []
    for turn, height, lift, radius in points:
        a, h = math.radians(azimuth + turn), math.radians(height)
        out.append((math.sin(a) * math.cos(h) * (0.119 + lift), 0.014 - math.cos(a) * math.cos(h) * (0.126 + lift),
                    1.668 + math.sin(h) * (0.116 + lift), radius))
    return out


def hair():
    locks = []
    # Stirn: zur Seite und nach hinten geworfene Tolle; Wurzeln unter dem Haaransatz
    for i, a in enumerate((-64, -53, -42, -32, -22, -12, -2, 8, 18, 28, 38, 49, 60)):
        way = -0.7 if a < -36 else 1
        lift = 0.012 + 0.021 * math.cos(math.radians(a * 0.95)) + 0.004 * math.sin(i * 2.1)
        root = 33 + 4 * math.cos(math.radians(a * 2.2))
        locks.append(lock(a - 6 * way, [(0, root, -0.004, 0.0070), (5 * way, root + 10, lift * 0.75, 0.0125), (15 * way, 57, lift, 0.0150),
                                        (32 * way, 67, lift * 0.85, 0.0125), (54 * way, 66, lift * 0.80 + 0.010, 0.0022)]))
    # Einzelne abstehende Spitzen machen den Umriss lebendig
    for a, h, turn, up in ((-30, 62, -34, 6), (20, 66, 40, 4), (52, 50, 26, 2), (74, 40, 20, -6), (-66, 54, -24, 4),
                           (100, 24, 18, -10), (-108, 22, -18, -10), (8, 44, 30, -8)):
        locks.append(lock(a, [(0, h, 0.012, 0.010), (turn * 0.4, h + up * 0.3, 0.024, 0.0105), (turn * 0.8, h + up * 0.7, 0.031, 0.0070),
                              (turn * 1.2, h + up + 5, 0.042, 0.0012)]))
    # Oberkopf bis Nacken in versetzten Reihen, unten in Spitzen auslaufend
    for height, count, shift, drop in ((74, 9, 0, 40), (56, 14, 12, 38), (38, 17, 0, 36), (20, 17, 9, 34), (2, 15, 16, 34),
                                       (-14, 12, 34, 30)):
        for i in range(count):
            a = 60 + shift / 2 + (360 - 120 - shift) * i / (count - 1)
            sway = 9 * math.sin(i * 2.4 + height)
            tip = 0.013 + 0.009 * math.sin(i * 1.7 + height)
            locks.append(lock(a, [(0, height + 8, 0.004, 0.0080), (sway * 0.4, height - drop * 0.30, 0.0105, 0.0145),
                                  (sway, height - drop * 0.72, 0.0085, 0.0110), (sway * 1.9, height - drop * 1.18, tip, 0.0020)]))
    # Schläfen laufen vor dem Ohr in den Bart aus
    for s in (1, -1):
        for turn, front in ((72, 0.0), (80, 0.001)):
            locks.append(lock(0, [(turn * s, 26, 0.002, 0.008), (turn * s, 4, 0.004, 0.011), ((turn + 3) * s, -18, 0.001 + front, 0.009),
                                  ((turn + 6) * s, -36, -0.002, 0.004)]))

    def shape(p):
        y = p[:, 1]
        hairline = 1.735 - 1.30 * np.maximum(y + 0.075, 0)
        back = 1.640 - 1.05 * np.clip(y - 0.02, 0, 0.09)
        d = smax(skull(p) - 0.0065, np.where(y > 0.02, np.minimum(hairline, back), np.maximum(hairline, 1.640)) - p[:, 2], 0.010)
        # Oben etwas dichter, damit zwischen den Strähnen keine Kopfhaut wirkt
        d = smin(d, ell(p, (0, 0.022, 1.690), (0.108, 0.116, 0.112)), 0.012)
        for points in locks:
            c = np.array(points)
            margin = c[:, 3].max() + 0.030
            near = np.all((p > c[:, :3].min(0) - margin) & (p < c[:, :3].max(0) + margin), axis=1)
            if near.any():
                d[near] = smin(d[near], chain(p[near], points, 4), 0.0028)
        return d

    make("head", "haare", shape, *BOX, HAIR, voxel=0.0024, tris=9000, ao=0.012)


def head():
    def neck(p):
        d = chain(p, [(0, 0.012, 1.40, 0.070), (0, 0.012, 1.48, 0.069), (0, 0.010, 1.57, 0.070)])
        return d

    make("head", "hals", neck, (-0.1, -0.1, 1.35), (0.1, 0.1, 1.64), SKIN, voxel=0.0035, tris=400)
    make("head", "gesicht", shortened(face), *BOX, SKIN, voxel=0.0021, tris=6000, tint=skin_tint, ao=0.009, rough=0.5)
    eyes()
    mouth_line()
    if STYLE["beard"]:
        greek_beard() if STYLE["greek_beard"] else beard()
    if STYLE["hair_show"]:
        hair()
    if STYLE["helmet"]:
        helmet()
