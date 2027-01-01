"""Optional London proxy scene. Run before bake.py in the same Blender process."""

import os
import random

import bpy
from mathutils import Vector

# Dedicated --factory-startup process. Keep the active scene for the next -P script.
if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Use a fresh background session with --factory-startup")
s = bpy.context.scene
for obj in s.objects:
    obj.hide_render = True
s.name = "Cockroach Simulator | London Crossing"
s.render.engine = "CYCLES"
s.cycles.samples = 48
s.cycles.max_bounces = 4
s.cycles.use_denoising = True
s.world = bpy.data.worlds.new("Urban Street 04")
s.world.use_nodes = True
w = s.world.node_tree
env = w.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.environ["STREET_HDR"])
w.links.new(env.outputs[0], w.nodes["Background"].inputs[0])
w.nodes["Background"].inputs[1].default_value = 0.32
s.view_settings.view_transform = "Standard"
random.seed(27)


def mat(name, c):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value = (*c, 1)
    return m


stone = mat("Portland limestone", (0.63, 0.54, 0.43))
leaf = mat("Plane tree", (0.06, 0.12, 0.025))


def box(p, d, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    o = bpy.context.object
    o.dimensions = d
    o.data.materials.append(m)
    return o


for i in [-1, 1]:
    box((i * 7, 3, 3), (1, 25, 6), stone)
    box((0, 3 + i * 4.65, 0.065), (13, 1, 0.13), stone)
for x, y in [(-3, 6), (3, 8), (-5, 2), (5, 3)]:
    box((x, y, 2), (0.15, 0.15, 4), leaf)
for i in range(100):
    a = random.uniform(-4, 4)
    b = random.uniform(0, 11)
    if abs(a + 1) < 1.4 and b < 8:
        continue
    for j in range(7):
        o = box(
            (
                a + random.gauss(0, 0.28),
                b + random.gauss(0, 0.3),
                random.uniform(2.6, 3.3),
            ),
            (random.uniform(0.1, 0.53), 0.18, 0.04),
            leaf,
        )
        o.rotation_euler = (random.random(), random.random(), random.random() * 6)
bpy.ops.object.light_add(type="SUN", location=(-3, 5, 4))
sun = bpy.context.object
sun.data.energy = 4.6
sun.data.color = (1, 0.78, 0.53)
sun.data.angle = 0.055
sun.rotation_euler = Vector((0.58, -0.9, -0.73)).to_track_quat("-Z", "Y").to_euler()
