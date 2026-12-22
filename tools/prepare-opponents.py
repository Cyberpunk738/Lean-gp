"""Bake and simplify the two prepared GLBs for distant AI riders.
blender -b -P tools/prepare-opponents.py -- MODELS_DIR
"""
import bpy,sys,gzip
from pathlib import Path
from mathutils import Matrix
folder=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(name):
 path=folder/(name+'.glb')
 if not path.exists():path.write_bytes(gzip.decompress((folder/(name+'.glb.gz')).read_bytes()))
 bpy.ops.import_scene.gltf(filepath=str(path))
load('prototype')
bike=set(bpy.context.scene.objects)
load('rider')
bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
# Bake the authored rider pose, retaining its materials and visual silhouette.
deps=bpy.context.evaluated_depsgraph_get()
for o in list(bpy.context.scene.objects):
 if o in bike or o.type!='MESH' or not any(m.type=='ARMATURE' for m in o.modifiers):continue
 ev=o.evaluated_get(deps);mesh=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=deps)
 mesh.transform(ev.matrix_world);new=bpy.data.objects.new('AI_'+o.name,mesh);bpy.context.collection.objects.link(new);bike.add(new)
for o in list(bpy.context.scene.objects):
 if o not in bike:bpy.data.objects.remove(o,do_unlink=True)
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 n=len(o.data.polygons)
 if n<300:continue
 bpy.context.view_layer.objects.active=o
 mod=o.modifiers.new('AI geometry LOD','DECIMATE');mod.ratio=.18 if n>1500 else .45
 bpy.ops.object.modifier_apply(modifier=mod.name)
# Merge static chassis and baked rider into a single mesh (material slots retained).
static=[o for o in bpy.context.scene.objects if o.type=='MESH' and not (o.parent and o.parent.name.startswith('wheel_'))]
bpy.ops.object.select_all(action='DESELECT')
for o in static:o.select_set(True)
bpy.context.view_layer.objects.active=static[0]
bpy.ops.object.join();bpy.context.object.name='opponent_body'
outfile=folder/'opponent.glb'
bpy.ops.export_scene.gltf(filepath=str(outfile),export_format='GLB',export_texcoords=False,export_animations=False)
(folder/'opponent.glb.gz').write_bytes(gzip.compress(outfile.read_bytes(),compresslevel=9,mtime=0))
for name in ('prototype','rider','opponent'):(folder/(name+'.glb')).unlink(missing_ok=True)
