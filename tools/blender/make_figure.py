"""Baut die Spielfigur (Krieger mit Bart) oder eine Wache (FIGUR=soldier|captain|heavy) und rendert Ansichten.

Aufruf:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python tools/blender/make_figure.py -- <Zielordner> kopf|koerper|<Ansicht ...>

Jedes Teil hängt starr an einem Gelenk wie in `FigureRig`, damit die Bewegungen weiter passen.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.append(str(Path(__file__).parent))
from figure_body import arm, leg, skirt, torso  # noqa: E402
from figure_head import head  # noqa: E402
from figure_joints import EMPTIES, make_joints  # noqa: E402


def build(part):
    """Kopf und Körper getrennt, damit beide gleichzeitig gebaut werden können."""
    make_joints()
    if part == "kopf":
        head()
        return
    torso()
    skirt()
    for side, s in (("L", 1), ("R", -1)):
        arm(side, s)
        leg(side, s)
        EMPTIES[f"arm{side}"].rotation_euler.y = math.radians(-13 * s)
        EMPTIES[f"elbow{side}"].rotation_euler = (math.radians(-10), math.radians(6 * s), 0)
        EMPTIES[f"leg{side}"].rotation_euler.y = math.radians(-2.5 * s)
        EMPTIES[f"ankle{side}"].rotation_euler = (0, math.radians(2.5 * s), math.radians(12 * s))


def stage():
    """Fotostudio: heller, nahtloser Hintergrund, weiches Hauptlicht, Streiflicht."""
    scene = bpy.context.scene
    verts, faces = [], []
    profile = [(-12, 0), (3, 0), (4, 0.15), (4.8, 0.7), (5.2, 1.8), (5.3, 9)]
    for y, z in profile:
        verts += [(-14, y, z), (14, y, z)]
    for i in range(len(profile) - 1):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mesh = bpy.data.meshes.new("studio")
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mat = bpy.data.materials.new("studio")
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.52, 0.47, 0.41, 1)
    mat.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.52, 0.47, 0.41, 1)
    mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.28
    mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
    mesh.materials.append(mat)
    backdrop = bpy.data.objects.new("studio", mesh)
    scene.collection.objects.link(backdrop)
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.80, 0.84, 0.92, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.38
    rig = bpy.data.objects.new("licht", None)
    scene.collection.objects.link(rig)
    for position, size, energy, color in (((-2.2, -2.8, 3.4), 1.6, 165, (1, 0.95, 0.88)), ((2.8, -2.4, 1.8), 2.2, 45, (0.9, 0.95, 1)),
                                          ((1.6, 2.4, 3.0), 1.0, 130, (1, 0.96, 0.9)), ((-2.2, 2.0, 2.2), 1.0, 60, (1, 0.96, 0.9))):
        light = bpy.data.lights.new("flaeche", "AREA")
        light.size, light.energy, light.color = size, energy, color
        obj = bpy.data.objects.new("flaeche", light)
        obj.location = position
        obj.rotation_euler = (Vector((0, 0, 1.1)) - Vector(position)).to_track_quat("-Z", "Y").to_euler()
        obj.parent = rig
        scene.collection.objects.link(obj)
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 64
    scene.eevee.use_raytracing = True
    scene.view_settings.view_transform = "Standard"
    camera = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    return camera


def shot(camera, path, turn, target, distance, size, tilt=0.06):
    """Die Figur dreht sich, Licht und Hintergrund bleiben stehen."""
    EMPTIES["hips"].rotation_euler.z = math.radians(-turn)
    eye = Vector((0, -distance, target + distance * tilt))
    camera.location = eye
    camera.rotation_euler = (Vector((0, 0, target)) - eye).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 85
    render = bpy.context.scene.render
    render.resolution_x, render.resolution_y = size
    render.filepath = path
    bpy.ops.render.render(write_still=True)


VIEWS = {
    "vorn": (0, 0.93, 4.9, (640, 1060), 0.06), "schraeg": (32, 0.93, 4.9, (640, 1060), 0.06),
    "hinten": (180, 0.93, 4.9, (640, 1060), 0.06),
    "gesicht": (0, 1.60, 1.35, (800, 800), 0.03), "gesicht-schraeg": (32, 1.60, 1.35, (800, 800), 0.03),
}


def load(out):
    bpy.ops.wm.open_mainfile(filepath=f"{out}/koerper.blend")
    with bpy.data.libraries.load(f"{out}/kopf.blend") as (source, target):
        target.objects = [name for name in source.objects if name.startswith("head__")]
    for obj in target.objects:
        bpy.context.collection.objects.link(obj)
        obj.parent = bpy.data.objects["head"]
    EMPTIES["hips"] = bpy.data.objects["hips"]


def main():
    """`kopf` und `koerper` bauen und speichern; Ansichtsnamen laden beides und rendern."""
    out, *jobs = sys.argv[sys.argv.index("--") + 1:]
    if jobs[0] in ("kopf", "koerper"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build(jobs[0])
        parts = [o for o in bpy.data.objects if o.type == "MESH"]
        print("TEILE", jobs[0], len(parts), "DREIECKE", sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons))
        bpy.ops.wm.save_as_mainfile(filepath=f"{out}/{jobs[0]}.blend")
        return
    load(out)
    camera = stage()
    for view in jobs:
        turn, target, distance, size, tilt = VIEWS[view]
        shot(camera, f"{out}/{view}.png", turn, target, distance, size, tilt)


main()
