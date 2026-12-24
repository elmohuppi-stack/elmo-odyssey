"""Vereinfacht das gebaute Modell und schreibt es als `src/assets/<FIGUR>.glb`.

Aufruf (nach `make_figure.py ... kopf` und `... koerper` in denselben Ordner):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python tools/blender/export_figure.py -- <Ordner mit kopf.blend und koerper.blend>
"""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path.append(str(Path(__file__).parent))
from figure_style import NAME  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "src" / "assets" / f"{NAME}.glb"

# Anteil der Dreiecke, die je Teil bleiben
KEEP = {"haare": 0.30, "bart": 0.45 if NAME == "hero" else 0.30, "gesicht": 0.40}
KEEP_HEAD, KEEP_BODY = 0.55, 0.32
# Wachen sieht man selten aus der Nähe, und es stehen mehrere im Bild
LIGHTER = 1.0 if NAME == "hero" else 0.55

# Glieder auf die Spielmaße strecken: Faktor für alles unterhalb des Gelenks
STRETCH = {"arm": 0.33 / 0.32, "elbow": 0.33 / 0.27, "knee": 0.42 / 0.40, "ankle": 0.07 / 0.09}


def load(folder):
    bpy.ops.wm.open_mainfile(filepath=f"{folder}/koerper.blend")
    with bpy.data.libraries.load(f"{folder}/kopf.blend") as (source, target):
        target.objects = [name for name in source.objects if name.startswith("head__")]
    for obj in target.objects:
        bpy.context.collection.objects.link(obj)


def simplify(obj):
    """Dreiecke verringern, Glieder strecken, ins Spielkoordinatensystem drehen."""
    joint, name = obj.name.split("__")
    name = name.split(".")[0]
    keep = KEEP.get(name, KEEP_HEAD if joint == "head" else KEEP_BODY)
    reduce = obj.modifiers.new("d", "DECIMATE")
    reduce.ratio = keep * LIGHTER
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = mesh
    factor = STRETCH.get(joint.rstrip("LR"))
    if factor:
        for vertex in mesh.vertices:
            if vertex.co.z < 0:
                vertex.co.z *= factor
    # Blender: vorn -Y. Nach dem glTF-Achsentausch (x, z, -y) ist vorn -Z wie im Spiel.
    mesh.transform(Matrix.Diagonal((-1, -1, 1, 1)))
    surface = "metall" if mesh.materials[0].name.startswith("metall") else "matt"
    return (joint, surface)


def main():
    load(sys.argv[sys.argv.index("--") + 1])
    groups = {}
    for obj in [o for o in bpy.data.objects if o.type == "MESH"]:
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        groups.setdefault(simplify(obj), []).append(obj)
    for obj in [o for o in bpy.data.objects if o.type != "MESH"]:
        bpy.data.objects.remove(obj)
    total = 0
    for (joint, surface), objects in groups.items():
        first = objects[0]
        if len(objects) > 1:
            with bpy.context.temp_override(active_object=first, selected_editable_objects=objects):
                bpy.ops.object.join()
        first.name = f"{joint}__{surface}"
        first.data.materials.clear()
        total += sum(len(p.vertices) - 2 for p in first.data.polygons)
    OUT.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_texcoords=False, export_normals=True,
                              export_materials="NONE", export_vertex_color="ACTIVE", export_all_vertex_colors=True)
    print("NETZE", len(groups), "DREIECKE", total, "KB", OUT.stat().st_size // 1024)


main()
