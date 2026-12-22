"""Blender 4.x: blender -b -P tools/prepare-models.py -- BIKE_DIR RIDER_DIR OUTPUT_DIR."""
import bpy, math, sys
from mathutils import Vector, Matrix
from pathlib import Path
bike_dir,rider_dir,out=map(Path,sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True)
def material(name, color, rough=.4, metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 m.diffuse_color=(*color,1);return m
def setmat(o,m):
 o.data.materials.clear();o.data.materials.append(m)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(path): bpy.ops.import_scene.gltf(filepath=str(path/'scene.gltf'))
def export(name):
 bpy.ops.export_scene.gltf(filepath=str(out/name),export_format='GLB',export_texcoords=False,export_animations=False,export_cameras=False,export_lights=False,export_keep_originals=False)
def bake_mesh(o,mat):
 mw=o.matrix_world.copy();o.parent=None;o.matrix_world=Matrix.Identity(4);o.data.transform(mat@mw);o.data.update()
def separate_halves(o):
 # Separate rear/front wheel components by triangle-centroid longitudinal position.
 import bmesh
 original=o.data.copy()
 for label,sign in [('rear',-1),('front',1)]:
  data=original.copy();bm=bmesh.new();bm.from_mesh(data)
  bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.y*sign<0],context='VERTS');bm.to_mesh(data);bm.free()
  p=bpy.data.objects.new(label+'_'+o.name,data);bpy.context.collection.objects.link(p)
  center=wheel_centers[label];p.data.transform(Matrix.Translation(-center));p.parent=wheel_nodes[label]
 bpy.data.objects.remove(o,do_unlink=True)
reset();imp(bike_dir)
# Blender +Y forward -> glTF -Z forward, matching Babylon's glTF root conversion.
orient=Matrix.Rotation(math.pi/2,4,'Z')
objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in objects: bake_mesh(o,orient)
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
mats={
 'brake':material('Brake steel',(.24,.27,.30),.33,.72),
 'livery':material('Team paint',(.52,.022,.031),.29,.15),
 'mechanics':material('Engine alloy',(.19,.21,.23),.44,.65),
 'rim':material('Forged wheels',(.045,.055,.065),.32,.55),
 'tyre':material('Slick rubber',(.021,.024,.025),.85),
 'chain':material('Chain steel',(.18,.16,.12),.48,.7),
 'gauge':material('Instruments',(.035,.05,.06),.5),
 'glass':material('Smoked screen',(.035,.065,.08),.18,.13),
 'cockpit':material('Cockpit carbon',(.045,.05,.055),.45,.2),
 'innerglass':material('Screen interior',(.035,.065,.08),.28,.12)}
accent=material('Fairing graphite',(.035,.043,.052),.36,.25)
white=material('Fairing pearl',(.72,.76,.77),.36,.1)
wheel_centers={'rear':Vector((0,-.7155,.307)),'front':Vector((0,.7195,.286))}
wheel_nodes={}
for key,p in wheel_centers.items():
 o=bpy.data.objects.new('wheel_'+key,None);bpy.context.collection.objects.link(o);o.location=p;wheel_nodes[key]=o
for o in objects:
 key=next(k for k in mats if '_mat_'+k in o.name);setmat(o,mats[key]);o.name=key
 if key=='livery':
  o.data.materials.append(accent);o.data.materials.append(white)
  for p in o.data.polygons:
   c=p.center
   # Use low bodywork graphite and a pearl band on upper rear bodywork.
   if c.z<.42: p.material_index=1
   elif c.y<-.48 and c.z>.79:p.material_index=2
 if key in ('rim','brake'):separate_halves(o)
 elif key=='tyre':
  label='rear' if sum(v.co.y for v in o.data.vertices)<0 else 'front'
  o.data.transform(Matrix.Translation(-wheel_centers[label]));o.parent=wheel_nodes[label];o.name=label+'_tire'
export('prototype.glb')
# Rider skeleton stays skinned. Strip animations (not motorcycle-specific) and pose the rig.
reset();imp(rider_dir)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
for o in bpy.context.scene.objects:
 if o.animation_data:o.animation_data_clear()
for action in list(bpy.data.actions):bpy.data.actions.remove(action)
for p in arm.pose.bones:p.matrix_basis.identity()
bpy.context.view_layer.update()
def bone(k):return next(p for p in arm.pose.bones if p.name.startswith('mixamorig:'+k+'_'))
def head(k):return arm.matrix_world@bone(k).head
def tail(k):return arm.matrix_world@bone(k).tail
def aim(k,direction):
 p=bone(k);mw=arm.matrix_world;h=head(k);old=tail(k)-h
 q=old.rotation_difference(Vector(direction));m=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@mw@p.matrix
 p.matrix=mw.inverted()@m;bpy.context.view_layer.update()
# Model is ~3.13 units tall. Scale factor .55 gives 1.72m standing stature.
# Rider faces -Y in source; pelvis will be mapped to bike seat.
def ik(upper,lower,target,pole):
 a=head(upper);v=Vector(target)-a;dist=v.length;u=v.normalized()
 l1=(tail(upper)-a).length;l2=(tail(lower)-head(lower)).length
 d=max(abs(l1-l2)+.002,min(l1+l2-.003,dist));proj=(l1*l1-l2*l2+d*d)/(2*d)
 pv=Vector(pole);pv=(pv-u*pv.dot(u)).normalized()
 joint=a+u*proj+pv*math.sqrt(max(0,l1*l1-proj*proj));aim(upper,joint-a);aim(lower,a+u*d-head(lower))
# Authored pose lattice: lean side x tuck/braking. Hands and feet share fixed contact targets.
hip=head('Hips')
poses=[(0,0),(-1,0),(1,0),(0,-1),(-1,-1),(1,-1),(0,1),(-1,1),(1,1)]
def pose(side,stance):
 for b in arm.pose.bones:b.matrix_basis.identity()
 bpy.context.view_layer.update()
 # source X is mirrored at the bike mount; positive side means rider's right.
 shift=Vector((-side*.24, .09*max(0,stance)-.035*max(0,-stance), -.035*abs(side)))
 p=bone('Hips');mw=arm.matrix_world;p.matrix=mw.inverted()@Matrix.Translation(shift)@mw@p.matrix
 bpy.context.view_layer.update()
 aim('Hips',(-side*.14,-.48-.11*max(0,-stance),.88))
 z=.52+.47*stance
 for k in ['Spine','Spine1','Spine2']:aim(k,(-side*.34,-.85,z))
 aim('Neck',(-side*.15,-.25,1));aim('Head',(0,-.05,1))
 for limb,sgn in [('Left',1),('Right',-1)]:
  aim(limb+'Shoulder',(sgn,-.25,-.14))
  ik(limb+'Arm',limb+'ForeArm',hip+Vector((sgn*.53,-1.22,-.12)),(sgn*.7,.1,-1))
  aim(limb+'Hand',(sgn*.02,-1,-.38))
  knee_out=.5+(.95 if sgn==-side else 0)
  ik(limb+'UpLeg',limb+'Leg',hip+Vector((sgn*.37,-.10,-1.0)),(sgn*knee_out,-1,.05))
  aim(limb+'Foot',(0,-1,-.16))
pose(0,0)
# Mesh material remapping, no original branded images exported.
suit=material('Rider leather graphite',(.045,.052,.062),.66)
panel=material('Rider accent red',(.48,.025,.035),.55)
boots=material('Rider boots rubber',(.022,.025,.028),.75)
shell=material('Helmet pearl',(.73,.76,.79),.29,.1)
visor=material('Helmet smoked visor',(.018,.029,.041),.16,.25)
skin=material('Hidden face',(.19,.105,.065),.75)
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 if o.name=='Icosphere':bpy.data.objects.remove(o,do_unlink=True);continue
 old=o.data.materials[0].name if o.data.materials else ''
 if 'Headwear' in old:
  # Identify the visor by original dark texels using UVs; do not retain texture.
  source=o.data.materials[0]
  img=next((n.image for n in source.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and ('BaseColor' in n.image.name or 'baseColor' in n.image.name)),None)
  if not img: img=next((n.image for n in source.node_tree.nodes if n.type=='TEX_IMAGE' and n.image),None)
  if img:
   import numpy as np
   w,h=img.size;px=np.empty(w*h*4,dtype=np.float32);img.pixels.foreach_get(px);px=px.reshape(h,w,4)
   uv=o.data.uv_layers.active.data
   values=[]
   for p in o.data.polygons:
    v=sum((uv[i].uv for i in p.loop_indices),Vector((0,0)))/len(p.loop_indices)
    rgb=px[min(h-1,int(v.y%1*h)),min(w-1,int(v.x%1*w)),:3]
    values.append(max(rgb)<.23)
  else: values=[False]*len(o.data.polygons)
  setmat(o,shell);o.data.materials.append(visor)
  for p,v in zip(o.data.polygons,values):p.material_index=int(v)
 elif 'Outfit' in old:
  setmat(o,suit);o.data.materials.append(panel)
  for p in o.data.polygons:
   # Distinguish shoulders and outer legs using rest-space world position.
   c=o.matrix_world@p.center
   if abs(c.x)>.23 and c.z>.34:p.material_index=1
 elif 'Skin' in old or 'Eye' in old or 'Teeth' in old:setmat(o,skin)
 else:setmat(o,boots)
# Recovery poses use the same rig, in source world coordinates. Keep hips at
# the mounting origin; the runtime moves the detached rider through the sequence.
def recovery_pose(kind):
 for b in arm.pose.bones:b.matrix_basis.identity()
 bpy.context.view_layer.update()
 crouch=kind=='crouch'
 aim('Hips',(0,-.16 if crouch else -.04,1))
 for k in ['Spine','Spine1','Spine2']:aim(k,(0,-.75 if crouch else -.12,1))
 aim('Neck',(0,-.08,1));aim('Head',(0,-.04,1))
 for limb,sgn in [('Left',1),('Right',-1)]:
  aim(limb+'Shoulder',(sgn,-.12,-.08))
  ik(limb+'Arm',limb+'ForeArm',hip+Vector((sgn*.46,-.7 if crouch else -.48,.05 if crouch else .13)),(sgn*.6,.1,-1))
  aim(limb+'Hand',(0,-.8,-.3))
  swing=(kind=='swing-left' and sgn==1) or (kind=='swing-right' and sgn==-1)
  foot=Vector((sgn*.29,.05,-1.48))
  if crouch:foot=Vector((sgn*.42,.15,-1.05))
  if swing:foot=Vector((sgn*.86,.22,-.28))
  ik(limb+'UpLeg',limb+'Leg',hip+foot,(sgn*.3,-1,.08))
  aim(limb+'Foot',(0,-1,-.17))
# Record the nine riding samples and four recovery samples before reparenting.
for frame,sample in enumerate(poses+['crouch','stand','swing-left','swing-right'],1):
 if isinstance(sample,str):recovery_pose(sample)
 else:pose(*sample)
 for b in arm.pose.bones:
  b.rotation_mode='QUATERNION'
  b.keyframe_insert('location',frame=frame);b.keyframe_insert('rotation_quaternion',frame=frame);b.keyframe_insert('scale',frame=frame)
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=len(poses)+4;bpy.context.scene.frame_set(1)
# Move the entire hierarchy as one unit, preserving skin matrices.
parent=bpy.data.objects.new('RiderMount',None);bpy.context.collection.objects.link(parent)
for o in list(bpy.context.scene.objects):
 if o!=parent and o.parent is None:
  mw=o.matrix_world.copy();o.parent=parent;o.matrix_world=mw
# Map rider -Y -> bike +Y by a half turn; mount hips at calibrated saddle.
scale=.55;rot=Matrix.Rotation(math.pi,4,'Z');mount=Vector((0,-.29,.93));parent.matrix_world=Matrix.Translation(mount)@rot@Matrix.Scale(scale,4)@Matrix.Translation(-hip)
# One authored animation lattice, sampled by gameplay rather than played as a clip.
bpy.ops.export_scene.gltf(filepath=str(out/'rider.glb'),export_format='GLB',export_texcoords=False,export_animations=True,export_frame_range=True,export_cameras=False,export_lights=False)
