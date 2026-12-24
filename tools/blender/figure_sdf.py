"""Weiche Formen als Abstandsfelder (negativ = innen) und ihre Umwandlung in Netze.

Jede Form ist eine Funktion `f(p)` mit p = Punkte (N, 3) in Metern: x rechts, vorn ist -y, z oben.
"""
import bpy
import numpy as np
import openvdb
from mathutils import Matrix, Vector

from figure_joints import EMPTIES, JOINTS, material


def smin(a, b, k):
    """Vereinigung mit weichem Übergang der Breite k."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def blend(parts, k):
    result = parts[0]
    for part in parts[1:]:
        result = smin(result, part, k)
    return result


def ell(p, center, radii, turn=None):
    """Ellipsoid; `turn` = Drehmatrix (3x3) der Achsen."""
    q = p - np.array(center)
    if turn is not None:
        q = q @ turn
    r = np.array(radii)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def cap(p, a, b, ra, rb):
    """Kapsel mit verlaufendem Radius."""
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    h = np.clip((p - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)


def curve(points, steps=6):
    """Weiche Kurve durch Punkte (Catmull-Rom), beliebig viele Spalten."""
    pts = np.array(points, float)
    out = []
    for i in range(len(pts) - 1):
        p0, p1 = pts[max(i - 1, 0)], pts[i]
        p2, p3 = pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for t in np.arange(steps) / steps:
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out + [pts[-1]])


def chain(p, points, steps=5):
    """Schlauch durch (x, y, z, r); die Radien laufen weich mit."""
    c = curve(points, steps)
    d = np.full(len(p), 1e3)
    for a, b in zip(c[:-1], c[1:]):
        d = np.minimum(d, cap(p, a[:-1], b[:-1], max(a[-1], 1e-4), max(b[-1], 1e-4)))
    return d


def chain2d(p, points, steps=6):
    """Wie `chain`, aber nur in der Vorderansicht (x, z, r). Für Formen, die der Oberfläche folgen."""
    flat = np.stack([p[:, 0], np.zeros(len(p)), p[:, 2]], axis=1)
    return chain(flat, [(x, 0, z, r) for x, z, r in points], steps)


def loft(p, rings, x=0.0, power=2.0):
    """Körper aus Querschnitten (z, halbe Breite, Tiefe vorn, Tiefe hinten), oben und unten offen."""
    c = curve(rings, 8)
    c = c[np.argsort(c[:, 0])]
    z = p[:, 2]
    rx, front, back = (np.interp(z, c[:, 0], c[:, i]) for i in (1, 2, 3))
    ry = np.where(p[:, 1] < 0, front, back)
    q = (np.abs((p[:, 0] - x) / rx) ** power + np.abs(p[:, 1] / ry) ** power) ** (1 / power)
    return (q - 1) * np.minimum(rx, ry)


def band(value, low, high):
    """Abstand zum Bereich low..high einer Koordinate."""
    return np.abs(value - (low + high) / 2) - (high - low) / 2


def bead(a, b, radius):
    """Wulst entlang der Schnittkante zweier Flächen (Metallrand, Naht)."""
    return np.sqrt(a * a + b * b) - radius


def sample(field, low, high, voxel, block=6):
    """Feld auf einem Gitter auswerten; fein nur in Blöcken nahe der Oberfläche."""
    low, high = np.array(low, float), np.array(high, float)
    blocks = np.ceil((high - low) / (voxel * block)).astype(int)
    index = np.stack(np.meshgrid(*[np.arange(n) for n in blocks], indexing="ij"), axis=-1).reshape(-1, 3)
    centers = low + (index * block + (block - 1) / 2) * voxel
    coarse = np.concatenate([field(c) for c in np.array_split(centers, max(1, len(centers) // 100_000))])
    values = np.repeat(np.repeat(np.repeat(coarse.reshape(blocks), block, 0), block, 1), block, 2).astype(np.float32)
    near = np.nonzero(np.abs(coarse) < voxel * block * 1.7)[0]
    offsets = np.stack(np.meshgrid(*[np.arange(block)] * 3, indexing="ij"), axis=-1).reshape(-1, 3)
    for part in np.array_split(near, max(1, len(near) // 1500)):
        cells = (index[part][:, None, :] * block + offsets[None]).reshape(-1, 3)
        values[cells[:, 0], cells[:, 1], cells[:, 2]] = field(low + cells * voxel)
    return values, low


def rgb(hex_color):
    c = np.array([int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def make(joint, name, field, low, high, color, voxel=0.003, tris=1500, metal=False, tint=None, ao=0.014,
         rough=0.6):
    """Feld in ein Netz wandeln, auf `tris` Dreiecke verringern, Farbe mit Vertiefungen einfärben."""
    values, origin = sample(field, low, high, voxel)
    grid = openvdb.FloatGrid(background=1.0)
    grid.copyFromArray(values)
    points, triangles, quads = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    if len(points) == 0:
        raise ValueError(f"leere Form: {name}")
    points = points * voxel + origin
    faces = [tuple(int(i) for i in f) for f in (*quads, *triangles)]
    # Ausrichtung prüfen: die Normale muss nach außen zeigen
    f = np.array(faces[0][:3])
    a, b, c = points[f]
    normal, mid = np.cross(b - a, c - a), (a + b + c) / 3
    normal = normal / np.linalg.norm(normal) * voxel
    if field(np.array([mid + normal]))[0] < field(np.array([mid - normal]))[0]:
        faces = [f[::-1] for f in faces]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces)
    temp = bpy.data.objects.new("temp", mesh)
    bpy.context.collection.objects.link(temp)
    count = sum(len(f) - 2 for f in faces)
    if count > tris:
        reduce = temp.modifiers.new("d", "DECIMATE")
        reduce.ratio = tris / count
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temp)
    paint(mesh, field, color, tint, ao)
    mesh.transform(Matrix.Translation(-Vector(JOINTS[joint][1])))
    mesh.shade_smooth()
    mesh.materials.clear()
    mesh.materials.append(material(metal, rough))
    obj = bpy.data.objects.new(f"{joint}__{name}", mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = EMPTIES[joint]
    return obj


def paint(mesh, field, color, tint, ao):
    """Farbe je Punkt: Grundton, Tönung und dunklere Vertiefungen."""
    n = len(mesh.vertices)
    p, normals = np.empty(n * 3), np.empty(n * 3)
    mesh.vertices.foreach_get("co", p)
    mesh.vertices.foreach_get("normal", normals)
    p, normals = p.reshape(-1, 3), normals.reshape(-1, 3)
    base = np.tile(rgb(color), (n, 1))
    if tint:
        base = tint(p, base)
    if ao:
        open_ = np.clip((field(p + normals * ao) - field(p)) / ao, 0, 1.15)
        base = base * (0.35 + 0.65 * np.clip(open_, 0, 1))[:, None] * (1 + 0.6 * np.clip(open_ - 1, 0, 1))[:, None]
    rgba = np.concatenate([np.clip(base, 0, 1), np.ones((n, 1))], axis=1)
    layer = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", rgba.ravel())
