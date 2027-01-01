"""Blender 4.3.2, Alpine gate."""
from pathlib import Path
import bpy,runpy,json
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
world=bpy.data.worlds.new("Dawn")
bpy.context.scene.world=world
world.use_nodes=True
tree=world.node_tree
env=tree.nodes.new("ShaderNodeTexEnvironment")
env.image=bpy.data.images.load(str(root/"art/sky.hdr"))
sky=tree.nodes["Background"]
tree.links.new(env.outputs["Color"],sky.inputs["Color"])
sky.inputs["Strength"].default_value=.26
bpy.ops.object.light_add(type='SUN',location=(0,0,20))
sun=bpy.context.object
from mathutils import Vector
sun.rotation_euler=Vector((.7,-.45,-.65)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=2.2
sun.data.color=(1,.79,.53)
stone=bpy.data.materials.new("Ochre")
stone.diffuse_color=(.05,.35,.32,1)
def box(x,s,y,w,d,h):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,s,y))
 ob=bpy.context.object
 ob.scale=(w,d,h)
 ob.data.materials.append(stone)
for side in (-1,1):
 box(side*5,10,2.5,.55,1,5)
 box(side*6,10,1.5,1.6,1,3)
box(0,10,5.3,11,.65,.85)
runpy.run_path(str(root.parents[2]/'skills/rendering/blender/bake.py'))['bake'](root/'module.json',root/'art',512,48)
