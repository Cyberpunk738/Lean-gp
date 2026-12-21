"""Render original Poly Haven tree_small_02 LOD1 into transparent, browser-size impostors.
Usage: blender -b /path/tree_small_02_1k.blend -t 4 -P tools/bake-tree.py -- /output
Source files from https://api.polyhaven.com/files/tree_small_02 (CC0, Rico Cilliers).
"""
import bpy,math,sys
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
source=bpy.data.objects['tree_small_02_LOD1']
# Remove source authoring collections, keeping only the baked LOD mesh and materials.
scene=bpy.data.scenes.new('Impostor bake')
scene.collection.objects.link(source)
source.hide_render=False;source.hide_viewport=False
for i in bpy.data.images:
 if i.source=='FILE':print(i.name,bpy.path.abspath(i.filepath),Path(bpy.path.abspath(i.filepath)).exists(),flush=True)
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.render.film_transparent=True;scene.render.resolution_x=640;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard';scene.view_settings.look='None';scene.view_settings.exposure=0;scene.view_settings.gamma=1
world=bpy.data.worlds.new('Diffuse daylight');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.76,.83,1,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.8;scene.world=world
light=bpy.data.lights.new('Directional daylight','SUN');light.energy=2.0;light.angle=.15
sun=bpy.data.objects.new('sun',light);scene.collection.objects.link(sun);sun.rotation_euler=(.54,-.57,-.8)
cam=bpy.data.cameras.new('Ortho');cam.type='ORTHO';cam.ortho_scale=5.2
camera=bpy.data.objects.new('camera',cam);scene.collection.objects.link(camera);scene.camera=camera
# Centred on actual mesh bounds; same scale and grounded pivot for all views.
bounds=[source.matrix_world@Vector(v) for v in source.bound_box];bottom=min(v.z for v in bounds);top=max(v.z for v in bounds)
centre=Vector(((min(v.x for v in bounds)+max(v.x for v in bounds))/2,(min(v.y for v in bounds)+max(v.y for v in bounds))/2,(bottom+top)/2))
print('bounds',tuple(centre),bottom,top,flush=True)
for idx,angle in enumerate((0,math.pi/2,math.pi/4)):
 camera.location=centre+Vector((math.cos(angle)*14,math.sin(angle)*14,.2));camera.rotation_euler=(centre-camera.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=str(out/f'tree_{idx}.png');bpy.ops.render.render(scene=scene.name,write_still=True)
