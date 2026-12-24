"""Rumpf, Panzer, Rock, Arme und Beine der Figur."""
import math

import numpy as np

from figure_joints import ARM_X, LEG_X
from figure_sdf import band, bead, blend, cap, chain, chain2d, curve, ell, loft, make, smax, smin

from figure_style import STYLE

SKIN, TUNIC, GOLD = STYLE["skin"], STYLE["tunic"], STYLE["armor"]
RIM, LEATHER, LEATHER_EDGE = STYLE["rim"], STYLE["leather"], STYLE["leather_edge"]
BOOT = STYLE["boot"]

TORSO = [(0.90, 0.160, 0.120, 0.112), (1.00, 0.152, 0.114, 0.106), (1.12, 0.164, 0.118, 0.110),
         (1.25, 0.200, 0.130, 0.122), (1.34, 0.206, 0.124, 0.122), (1.42, 0.176, 0.100, 0.104),
         (1.47, 0.110, 0.080, 0.086)]
SKIRT = [(0.60, 0.236, 0.172, 0.164), (0.78, 0.208, 0.150, 0.144), (0.92, 0.172, 0.126, 0.119),
         (1.00, 0.152, 0.113, 0.105)]


# Muskelrelief: Linien in der Vorderansicht (x, z, Breite), Tiefe in Metern
GROOVES = (
    ([(0, 1.355, 0.004), (0, 1.045, 0.004)], 0.0065),
    ([(0.006, 1.246, 0.004), (0.040, 1.228, 0.005), (0.085, 1.226, 0.005), (0.128, 1.252, 0.004), (0.150, 1.290, 0.002)], 0.0085),
    ([(0.010, 1.214, 0.003), (0.046, 1.196, 0.004), (0.078, 1.160, 0.004), (0.086, 1.105, 0.004), (0.070, 1.040, 0.003)], 0.0060),
    ([(0, 1.156, 0.003), (0.074, 1.160, 0.003)], 0.0050),
    ([(0, 1.104, 0.003), (0.076, 1.108, 0.003)], 0.0050),
)


def cuirass(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)
    d = loft(p, TORSO, power=2.35)
    d = smin(d, ell(q, (0.070, -0.076, 1.300), (0.112, 0.064, 0.092)), 0.020)
    d = smin(d, ell(q, (0.030, -0.070, 1.120), (0.080, 0.062, 0.110)), 0.020)
    front = np.clip(-p[:, 1] / 0.05, 0, 1)
    for points, depth in GROOVES:
        d = d + depth * front * np.exp(-(np.maximum(chain2d(q, points, 4), 0) / 0.0085) ** 2)
    # Rücken: Schulterblätter und Wirbelsäule
    d = smin(d, ell(q, (0.085, 0.080, 1.300), (0.084, 0.050, 0.095)), 0.035)
    return smax(d, -cap(p, (0, 0.146, 1.36), (0, 0.134, 1.05), 0.013, 0.010), 0.030)


def cuirass_cut(p):
    """Halsausschnitt, Armlöcher und Unterkante."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)
    q[:, 2] = np.minimum(q[:, 2], 1.482)  # nach oben offen
    neck = ell(q, (0, -0.030, 1.482), (0.122, 0.190, 0.084))
    arms = cap(q, (0.264, 0, 1.48), (0.262, 0, 1.285), 0.074, 0.066)
    return smax(smax(smax(-neck, -arms, 0.01), 1.03 - p[:, 2], 0.005), p[:, 2] - 1.447, 0.01)


def torso():
    box = ((-0.27, -0.22, 0.90), (0.27, 0.20, 1.50))

    def tunic(p):
        d = loft(p, TORSO, power=2.3) + 0.020
        return smax(smax(d, p[:, 2] - 1.462, 0.012), 0.92 - p[:, 2], 0.01)

    def collar(p):
        ring = loft(p, [(1.40, 0.100, 0.086, 0.088), (1.45, 0.086, 0.076, 0.080), (1.50, 0.078, 0.070, 0.076)])
        slope = p[:, 2] - (1.452 + 0.16 * p[:, 1])
        return smin(bead(ring, slope, 0.011), smax(np.abs(ring + 0.004) - 0.008, slope, 0.004), 0.006)

    def plate(p):
        return smax(cuirass(p), cuirass_cut(p), 0.004)

    def rim(p):
        return bead(cuirass(p), cuirass_cut(p), 0.0085)

    def strap(p):
        a, b = np.array([0.150, 1.44]), np.array([-0.135, 1.03])
        along = (b - a) / np.linalg.norm(b - a)
        side = (p[:, 0] - a[0]) * along[1] - (p[:, 2] - a[1]) * along[0]
        # Der Gurt spannt sich über die Muskeln, statt ihnen zu folgen
        body = smin(cuirass(p), ell(p, (0, -0.080, 1.22), (0.165, 0.072, 0.20)), 0.05)
        d = smax(np.abs(body - 0.006) - 0.006, np.abs(side) - 0.021, 0.005)
        return smax(smax(d, p[:, 1] - 0.02, 0.005), 1.03 - p[:, 2], 0.004)

    make("torso", "tunika", tunic, *box, TUNIC, tris=700)
    make("torso", "kragen", collar, *box, STYLE["collar"], voxel=0.0025, tris=500, ao=0.008)
    make("torso", "panzer", plate, *box, GOLD, voxel=0.0028, tris=3600, metal=True, rough=0.44, ao=0.020)
    make("torso", "panzerrand", rim, *box, RIM, voxel=0.0024, tris=1700, metal=True, rough=0.38, ao=0)
    make("torso", "gurt", strap, *box, LEATHER, voxel=0.0024, tris=500, ao=0.008)
    belt()


def belt():
    box = ((-0.21, -0.19, 0.92), (0.21, 0.17, 1.07))

    def hull(p):
        return loft(p, TORSO, power=2.3)

    def strap(p):
        return smax(np.abs(hull(p) - 0.012) - 0.010, band(p[:, 2], 0.950, 1.036), 0.006)

    def edges(p):
        low, high = (bead(hull(p) - 0.021, p[:, 2] - z, 0.0052) for z in (0.957, 1.029))
        tongue = smax(np.abs(hull(p) - 0.024) - 0.005,
                      smax(band(p[:, 2], 0.970, 1.016), np.abs(p[:, 0] - 0.085) + np.maximum(
                          np.abs(p[:, 2] - 0.993) - 0.008, 0) * 0.8 - 0.060, 0.004), 0.004)
        return np.minimum(np.minimum(low, high), smax(tongue, p[:, 1], 0.004))

    def buckle(p):
        q = np.abs(np.stack([p[:, 0], p[:, 2] - 0.993], axis=1))
        frame = np.abs(smax(q[:, 0] - 0.041, q[:, 1] - 0.037, 0.014)) - 0.0075
        d = smax(frame, np.abs(p[:, 1] + 0.143) - 0.010, 0.006)
        return smin(d, cap(p, (0, -0.152, 0.993), (0.036, -0.154, 0.993), 0.0055, 0.0045), 0.003)

    make("torso", "guertel", strap, *box, LEATHER, voxel=0.0025, tris=700, ao=0.01)
    make("torso", "guertelrand", edges, *box, LEATHER_EDGE, voxel=0.002, tris=1300, ao=0)
    make("torso", "schnalle", buckle, (-0.06, -0.18, 0.93), (0.06, -0.12, 1.05), RIM, voxel=0.0015,
         tris=700, metal=True, rough=0.38, ao=0.008)


def skirt():
    box = ((-0.28, -0.22, 0.58), (0.28, 0.21, 1.01))
    count = 14

    def cone(p):
        return loft(p, SKIRT, power=2.1)

    def cloth(p):
        angle = np.arctan2(p[:, 1] / 0.17, p[:, 0] / 0.236)
        depth = np.clip((0.90 - p[:, 2]) / 0.30, 0, 1)
        d = np.abs(cone(p) + 0.012 - 0.0055 * depth * np.cos(angle * count)) - 0.007
        return smax(d, band(p[:, 2], 0.602, 1.00), 0.006)

    def hem(p):
        angle = np.arctan2(p[:, 1] / 0.17, p[:, 0] / 0.236)
        depth = np.clip((0.90 - p[:, 2]) / 0.30, 0, 1)
        return bead(cone(p) + 0.005 - 0.0055 * depth * np.cos(angle * count), p[:, 2] - 0.627, 0.0028)

    def strap_shape(p, inset=0.0):
        """Abstand in der Fläche: `count` Streifen rundum, unten spitz."""
        angle = np.arctan2(p[:, 1] / 0.17, p[:, 0] / 0.236) - math.pi / 2
        step = 2 * math.pi / count
        local = (angle + step / 2) % step - step / 2
        c = curve(SKIRT, 8)
        around = (np.interp(p[:, 2], c[:, 0], c[:, 1]) + np.interp(p[:, 2], c[:, 0], c[:, 2])) / 2 + 0.01
        u = np.abs(local * around)
        half = 0.0265 + 0.055 * np.clip(0.95 - p[:, 2], 0, 1) * 0.5
        bottom = 0.668 + np.maximum(u - 0.016, 0) * 0.85
        return smax(u - half, bottom - p[:, 2], 0.004) + inset

    def strips(p):
        d = smax(np.abs(cone(p) - 0.010) - 0.0075, strap_shape(p), 0.005)
        return smax(d, p[:, 2] - 0.975, 0.004)

    def strip_edges(p):
        return smax(bead(cone(p) - 0.0165, strap_shape(p, 0.004), 0.0042), p[:, 2] - 0.960, 0.003)

    def studs(p):
        d = np.full(len(p), 1.0)
        c = curve(SKIRT, 8)
        rx, front, back = (float(np.interp(0.700, c[:, 0], c[:, i])) + 0.019 for i in (1, 2, 3))
        for i in range(count):
            a = 2 * math.pi * i / count + math.pi / 2
            y = math.sin(a)
            d = np.minimum(d, np.linalg.norm(
                p - np.array([math.cos(a) * rx, y * (back if y > 0 else front), 0.700]), axis=1) - 0.0125)
        return d

    def shorts(p):
        """Kurze Hose unter dem Rock, damit man beim Liegen nicht hineinsieht."""
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)
        return smin(ell(p, (0, 0, 0.900), (0.140, 0.104, 0.080)), ell(q, (0.100, 0, 0.835), (0.092, 0.092, 0.085)), 0.03)

    make("hips", "hose", shorts, *box, STYLE["shorts"], tris=600)
    make("hips", "rock", cloth, *box, TUNIC, voxel=0.0032, tris=2200, ao=0.016)
    make("hips", "saum", hem, *box, STYLE["hem"], voxel=0.0022, tris=700, ao=0)
    make("hips", "streifen", strips, *box, LEATHER, voxel=0.0026, tris=3000, ao=0.012)
    make("hips", "streifenrand", strip_edges, *box, LEATHER_EDGE, voxel=0.0022, tris=3000, ao=0)
    make("hips", "nieten", studs, *box, RIM, voxel=0.0022, tris=1000, metal=True, rough=0.38, ao=0)


def arm(side, s):
    x = ARM_X * s
    a, e, w = f"arm{side}", f"elbow{side}", f"wrist{side}"

    def mirrored(p):
        """Auf die linke Seite spiegeln: positiv = nach außen."""
        return np.stack([p[:, 0] * s, p[:, 1], p[:, 2]], axis=1)

    def upper(p):
        q = mirrored(p)
        d = chain(q, [(ARM_X, 0, 1.39, 0.058), (ARM_X, 0, 1.24, 0.055), (ARM_X, 0, 1.11, 0.0455), (ARM_X, 0, 1.04, 0.044)])
        d = smin(d, ell(q, (ARM_X - 0.002, -0.020, 1.205), (0.048, 0.044, 0.078)), 0.02)
        return smin(d, ell(q, (ARM_X + 0.006, 0.020, 1.215), (0.050, 0.044, 0.085)), 0.02)

    def fore(p):
        q = mirrored(p)
        d = chain(q, [(ARM_X, 0, 1.095, 0.0435), (ARM_X, 0, 1.055, 0.0452), (ARM_X, 0, 0.99, 0.050), (ARM_X, 0, 0.90, 0.041), (ARM_X, 0, 0.79, 0.031)])
        return smin(d, ell(q, (ARM_X, 0.020, 1.055), (0.026, 0.028, 0.030)), 0.02)

    def sleeve_hull(p):
        return loft(p, [(1.20, 0.084, 0.082, 0.082), (1.32, 0.077, 0.075, 0.075), (1.40, 0.066, 0.066, 0.066),
                        (1.45, 0.034, 0.034, 0.034)], x=x)

    def sleeve_edge(p):
        return 1.248 - p[:, 2] + 0.12 * (p[:, 0] * s - ARM_X)

    def sleeve(p):
        angle = np.arctan2(p[:, 1], p[:, 0] - x)
        fold = 0.0022 * np.cos(angle * 7) * np.clip((1.36 - p[:, 2]) / 0.1, 0, 1)
        d = np.maximum(sleeve_hull(p) - fold, -(sleeve_hull(p) + 0.014) * (p[:, 2] < 1.36) - 1.0 * (p[:, 2] >= 1.36))
        return smax(smax(d, sleeve_edge(p), 0.006), p[:, 2] - 1.445, 0.006)

    def sleeve_trim(p):
        return bead(sleeve_hull(p) - 0.001, sleeve_edge(p) + 0.018, 0.0042)

    make(a, "oberarm", upper, (x - 0.09, -0.09, 0.98), (x + 0.09, 0.09, 1.46), SKIN, tris=900)
    make(e, "unterarm", fore, (x - 0.08, -0.08, 0.74), (x + 0.08, 0.08, 1.13), SKIN, tris=700)
    box = ((x - 0.12, -0.12, 1.20), (x + 0.12, 0.12, 1.47))
    make(a, "aermel", sleeve, *box, TUNIC, tris=900)
    make(a, "aermelborte", sleeve_trim, *box, RIM, voxel=0.002, tris=500, ao=0)
    bracer(e, x)
    pauldron(a, x, mirrored)
    hand(w, x, s, mirrored)


def bracer(joint, x):
    box = ((x - 0.09, -0.09, 0.77), (x + 0.09, 0.09, 1.00))

    def hull(p):
        return loft(p, [(0.79, 0.045, 0.046, 0.046), (0.88, 0.054, 0.054, 0.054), (0.98, 0.065, 0.063, 0.063)], x=x)

    def cuff(p):
        return smax(np.abs(hull(p) + 0.006) - 0.008, band(p[:, 2], 0.805, 0.972), 0.005)

    def rims(p):
        return blend([bead(hull(p), p[:, 2] - z, 0.0068) for z in (0.808, 0.827, 0.950, 0.969)], 0.002)

    make(joint, "schiene", cuff, *box, LEATHER, voxel=0.0026, tris=600, ao=0.01)
    make(joint, "schienenrand", rims, *box, LEATHER_EDGE, voxel=0.0024, tris=1000, ao=0.008)


def pauldron(joint, x, mirrored):
    """Zwei überlappende Bronzeplatten mit Wulstrand."""
    box = ((x - 0.17, -0.16, 1.24), (x + 0.17, 0.16, 1.51))

    def upper(p):
        return ell(mirrored(p), (0.268, 0, 1.372), (0.112, 0.112, 0.092))

    def upper_cut(p):
        q = mirrored(p)
        slant = 1.352 + 0.30 * np.abs(q[:, 0] - 0.262) - q[:, 2]
        return smax(slant, 0.196 - q[:, 0], 0.012)

    def lower(p):
        return ell(mirrored(p), (0.272, 0, 1.338), (0.112, 0.104, 0.094))

    def lower_cut(p):
        q = mirrored(p)
        slant = 1.302 + 0.22 * np.abs(q[:, 0] - 0.290) - q[:, 2]
        return smax(smax(slant, 0.226 - q[:, 0], 0.012), q[:, 2] - 1.40, 0.004)

    def plates(p):
        a = smax(np.abs(upper(p)) - 0.005, upper_cut(p), 0.004)
        return np.minimum(a, smax(np.abs(lower(p)) - 0.005, lower_cut(p), 0.004))

    def rims(p):
        d = np.minimum(bead(upper(p), upper_cut(p), 0.0085),
                       smax(bead(lower(p), lower_cut(p), 0.0075), p[:, 2] - 1.36, 0.004))
        q = mirrored(p)
        for y in (-1, 1):
            d = np.minimum(d, ell(q, (0.232, 0.100 * y, 1.392), (0.011, 0.012, 0.011)))
        return d

    make(joint, "schulter", plates, *box, GOLD, voxel=0.0028, tris=1700, metal=True, rough=0.44, ao=0.012)
    make(joint, "schulterrand", rims, *box, RIM, voxel=0.0024, tris=1500, metal=True, rough=0.38, ao=0)


def hand(joint, x, s, mirrored):
    o = ARM_X

    def shape(p):
        q = mirrored(p)
        d = chain(q, [(o, 0, 0.80, 0.031), (o, 0, 0.770, 0.029)])
        d = smin(d, ell(q, (o + 0.002, -0.002, 0.730), (0.024, 0.043, 0.050)), 0.018)
        for y, length, r in ((-0.034, 0.072, 0.0120), (-0.0115, 0.082, 0.0124), (0.0115, 0.077, 0.0120), (0.033, 0.062, 0.0108)):
            top = 0.708 + abs(y) * 0.15
            d = smin(d, chain(q, [(o + 0.002, y * 0.92, top, r), (o + 0.004, y * 1.02, top - length * 0.45, r),
                                  (o - 0.006, y * 1.00, top - length * 0.82, r * 0.95),
                                  (o - 0.020, y * 0.94, top - length * 1.10, r * 0.82)]), 0.0032)
        thumb = chain(q, [(o - 0.004, -0.026, 0.758, 0.017), (o - 0.014, -0.050, 0.725, 0.0148),
                          (o - 0.020, -0.057, 0.692, 0.0128), (o - 0.024, -0.052, 0.668, 0.0105)])
        return smin(d, thumb, 0.010)

    make(joint, "hand", shape, (x - 0.07, -0.09, 0.60), (x + 0.07, 0.07, 0.84), SKIN, voxel=0.002, tris=1500, ao=0.009)


def leg(side, s):
    x = LEG_X * s
    thigh, knee, ankle = f"leg{side}", f"knee{side}", f"ankle{side}"

    def upper(p):
        d = chain(p, [(x * 0.70, 0, 0.90, 0.060), (x * 0.92, 0, 0.78, 0.076), (x, 0, 0.68, 0.080), (x, -0.002, 0.58, 0.067), (x, 0, 0.48, 0.056)])
        return smin(d, ell(p, (x, -0.022, 0.535), (0.044, 0.046, 0.044)), 0.025)

    def lower(p):
        return chain(p, [(x, 0, 0.50, 0.057), (x, 0.010, 0.40, 0.058), (x, 0.006, 0.30, 0.050)])

    make(thigh, "schenkel", upper, (x - 0.11, -0.11, 0.41), (x + 0.11, 0.11, 0.99), SKIN, voxel=0.0035, tris=900)
    make(knee, "wade", lower, (x - 0.08, -0.08, 0.24), (x + 0.08, 0.09, 0.57), SKIN, voxel=0.0035, tris=500)
    boot(knee, ankle, x)
    if STYLE["greaves"]:
        greave(knee, x)


def boot(knee, ankle, x):
    def shaft_hull(p):
        return loft(p, [(0.08, 0.053, 0.056, 0.056), (0.18, 0.054, 0.054, 0.060), (0.30, 0.065, 0.062, 0.076),
                        (0.42, 0.070, 0.066, 0.078)], x=x)

    def shaft(p):
        return smax(np.abs(shaft_hull(p) + 0.010) - 0.010, band(p[:, 2], 0.075, 0.418), 0.006)

    def cuffs(p):
        d = [smax(np.abs(shaft_hull(p) - 0.003) - 0.005, band(p[:, 2], low, high), 0.004)
             for low, high in ((0.345, 0.372), (0.392, 0.420), (0.140, 0.164))]
        return np.minimum(np.minimum(d[0], d[1]), d[2])

    def foot_hull(p):
        d = ell(p, (x, 0.024, 0.052), (0.052, 0.058, 0.056))
        d = smin(d, chain(p, [(x, 0, 0.115, 0.050), (x, -0.030, 0.082, 0.049), (x, -0.075, 0.052, 0.046)]), 0.03)
        return smin(d, ell(p, (x, -0.102, 0.044), (0.057, 0.066, 0.042)), 0.03)

    def foot(p):
        return smax(foot_hull(p), 0.018 - p[:, 2], 0.004)

    def outline(p):
        flat = np.stack([p[:, 0], p[:, 1], np.zeros(len(p))], axis=1)
        return smin(cap(flat, (x, 0.030, 0), (x, -0.02, 0), 0.056, 0.053),
                    ell(flat, (x, -0.098, 0), (0.063, 0.078, 0.06)), 0.03)

    def sole(p):
        return smax(outline(p), band(p[:, 2], 0.0, 0.021), 0.005)

    def strap(p):
        return smax(np.abs(foot_hull(p) - 0.003) - 0.005,
                    np.maximum(np.abs((p[:, 1] + 0.052) + (p[:, 2] - 0.09) * 0.5) - 0.012, 0.030 - p[:, 2]), 0.004)

    shaft_box = ((x - 0.1, -0.1, 0.05), (x + 0.1, 0.11, 0.45))
    foot_box = ((x - 0.1, -0.20, -0.01), (x + 0.1, 0.11, 0.19))
    make(knee, "schaft", shaft, *shaft_box, BOOT, tris=700, ao=0.012)
    make(knee, "schaftriemen", cuffs, *shaft_box, LEATHER_EDGE, voxel=0.0024, tris=900, ao=0.008)
    make(ankle, "fuss", foot, *foot_box, BOOT, tris=900, ao=0.014)
    make(ankle, "fussriemen", strap, *foot_box, LEATHER_EDGE, voxel=0.0024, tris=400, ao=0.008)
    make(ankle, "sohle", sole, *foot_box, STYLE["sole"], voxel=0.0026, tris=400, ao=0)


def greave(joint, x):
    """Beinschiene mit Kniebuckel, vorn offen gewölbt, rundum mit Wulstrand."""
    box = ((x - 0.12, -0.14, 0.09), (x + 0.12, 0.06, 0.56))

    def hull(p):
        d = loft(p, [(0.10, 0.060, 0.072, 0.070), (0.20, 0.061, 0.072, 0.070), (0.32, 0.073, 0.078, 0.080),
                     (0.42, 0.076, 0.078, 0.080), (0.52, 0.066, 0.074, 0.080)], x=x, power=2.2)
        d = smin(d, ell(p, (x, -0.054, 0.447), (0.047, 0.048, 0.050)), 0.005)
        d = smin(d, cap(p, (x, -0.068, 0.37), (x, -0.066, 0.12), 0.012, 0.010), 0.020)
        q = np.stack([np.abs(p[:, 0] - x), p[:, 1], p[:, 2]], axis=1)
        line = chain2d(q, [(0.052, 0.385, 0.0022), (0.034, 0.335, 0.0026), (0.031, 0.270, 0.0024), (0.036, 0.200, 0.0010)])
        return d + 0.0035 * np.clip(1 - np.maximum(line, 0) / 0.004, 0, 1)

    def cut(p):
        dx = np.abs(p[:, 0] - x)
        top = p[:, 2] - (0.520 - 10.0 * np.maximum(dx - 0.012, 0) ** 2)
        bottom = 0.122 + 2.0 * np.maximum(dx - 0.02, 0) ** 2 - p[:, 2]
        return smax(smax(top * 0.8, bottom, 0.004), p[:, 1] + 0.004, 0.02)

    make(joint, "beinschiene", lambda p: smax(np.abs(hull(p)) - 0.005, cut(p), 0.004), *box, GOLD, voxel=0.0028,
         tris=1600, metal=True, rough=0.44, ao=0.016)
    make(joint, "beinschienenrand", lambda p: bead(hull(p), cut(p), 0.0075), *box, RIM, voxel=0.0024, tris=900,
         metal=True, rough=0.38, ao=0)
