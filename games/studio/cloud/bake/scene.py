"""Blender 4.3.2, 8 m road section with an open stone arcade."""
from pathlib import Path
import bpy,runpy,json
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
world=bpy.data.worlds.new("Dawn")
bpy.context.scene.world=world
world.use_nodes=True
tree=world.node_tree
env=tree.nodes.new("ShaderNodeTexEnvironment")
env.image=bpy.data.images.load(str(root.parent/"art/sky.hdr"))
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
stone.diffuse_color=(.38,.22,.12,1)
def box(x,s,y,w,d,h):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,s,y))
 ob=bpy.context.object
 ob.scale=(w,d,h)
 ob.data.materials.append(stone)
for side in (-1,1):
 box(side*3.9,16,.32,.4,40,.64)
 for s in range(8,25,4): box(side*3.8,s,3,.8,.9,6)
box(0,16,5.75,8.7,17,.5)
runpy.run_path(str(root/'bake.py'))['bake'](root/'module.json',root.parent/'art',512,48)
