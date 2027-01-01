"""Run with Blender in background mode and a verified Qwantani Dusk 2 HDR."""
import bpy, os, runpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'fjordrush/src/art'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.world=world=bpy.data.worlds.new("Sund")
world.use_nodes=True
nodes=world.node_tree
sky=nodes.nodes.new("ShaderNodeTexEnvironment")
sky.image=bpy.data.images.load(os.environ['FJORD_HDR'])
scene.view_settings.view_transform='AgX'
scene.view_settings.exposure=-.5
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=92
sky.image.save_render(str(out/'dawn.webp'),scene=scene)
nodes.links.new(sky.outputs[0],nodes.nodes['Background'].inputs[0])
nodes.nodes['Background'].inputs[1].default_value=.47
bpy.ops.object.light_add(type='SUN',location=(0,0,20))
sun=bpy.context.object
from mathutils import Vector
sun.rotation_euler=Vector((.8,-.44,-.54)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=2.65
sun.data.color=(1,.69,.42)
def block(x,y,z,w,d,h,tint):
 bpy.ops.mesh.primitive_cube_add(size=1, location=(x,y,z))
 o=bpy.context.object
 o.scale=w,d,h
 m=bpy.data.materials.new('Pine')
 m.diffuse_color=(*tint,1)
 o.data.materials.append(m)
for side in (-1,1):
 for s in range(6,19,3):block(side*6,s,2.7,.55,.55,5.4,(.55,.12,.05))
 block(side*6,12,.48,.8,12,.96,(.31,.13,.08))
block(0,12,5.45,14,13,.5,(.32,.15,.08))
runpy.run_path(str(root.parent/'skills/rendering/blender/bake.py'))['bake'](root/'fjordrush/docs/module.json',out,256,64)
