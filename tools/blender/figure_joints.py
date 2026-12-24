"""Gelenke der Figur (wie in `FigureRig`) und gemeinsame Materialien."""
import bpy
from mathutils import Vector

ARM_X, LEG_X = 0.255, 0.115

# Gelenke: Name -> (Elternteil, Position in Weltkoordinaten, Füße bei z = 0)
JOINTS = {
    "hips": (None, (0, 0, 0.91)),
    "torso": ("hips", (0, 0, 0.91)),
    "head": ("torso", (0, 0, 1.44)),
}
for side, s in (("L", 1), ("R", -1)):
    JOINTS[f"arm{side}"] = ("torso", (ARM_X * s, 0, 1.38))
    JOINTS[f"elbow{side}"] = (f"arm{side}", (ARM_X * s, 0, 1.06))
    JOINTS[f"wrist{side}"] = (f"elbow{side}", (ARM_X * s, 0, 0.79))
    JOINTS[f"leg{side}"] = ("hips", (LEG_X * s, 0, 0.91))
    JOINTS[f"knee{side}"] = (f"leg{side}", (LEG_X * s, 0, 0.49))
    JOINTS[f"ankle{side}"] = (f"knee{side}", (LEG_X * s, 0, 0.09))

EMPTIES = {}


def make_joints():
    EMPTIES.clear()
    for name, (parent, position) in JOINTS.items():
        empty = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(empty)
        EMPTIES[name] = empty
        if parent:
            empty.parent = EMPTIES[parent]
            empty.location = Vector(position) - Vector(JOINTS[parent][1])
        else:
            empty.location = position


def material(metal, rough):
    """Ein Material je Oberfläche; die Farbe steckt in den Punkten (`Col`)."""
    name = f"{'metall' if metal else 'matt'}-{rough}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    node = nodes["Principled BSDF"]
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Col"
    mat.node_tree.links.new(color.outputs["Color"], node.inputs["Base Color"])
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = 0.7 if metal else 0.0
    node.inputs["Specular IOR Level"].default_value = 0.5 if metal else 0.3
    return mat
