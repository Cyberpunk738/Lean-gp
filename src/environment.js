import {Mesh, VertexData, StandardMaterial, Color3, DynamicTexture, MeshBuilder, Matrix, Vector3, Quaternion} from '@babylonjs/core';
import {trackScenery} from './track-layout.js';
const box=VertexData.CreateBox({size:1});
function batchBoxes(scene,name,material,items){
 const p=[],n=[],u=[],idx=[];
 for(const b of items){
  const offset=p.length/3,c=Math.cos(b.heading),s=Math.sin(b.heading),cp=Math.cos(b.pitch??0),sp=Math.sin(b.pitch??0);
  for(let i=0;i<box.positions.length;i+=3){
   const x=box.positions[i]*b.w,rawZ=box.positions[i+2]*b.d,rawY=box.positions[i+1]*b.h,z=rawZ*cp-rawY*sp,y=rawY*cp+rawZ*sp;
   p.push(b.x+x*c+z*s,b.y+y,b.z-x*s+z*c);
   const nx=box.normals[i],rawNZ=box.normals[i+2],rawNY=box.normals[i+1],nz=rawNZ*cp-rawNY*sp,ny=rawNY*cp+rawNZ*sp;n.push(nx*c+nz*s,ny,-nx*s+nz*c);
  }
  u.push(...box.uvs);for(const i of box.indices)idx.push(offset+i);
 }
 const data=new VertexData();data.positions=p;data.normals=n;data.uvs=u;data.indices=idx;
 const mesh=new Mesh(name,scene);data.applyToMesh(mesh);mesh.material=material;mesh.receiveShadows=true;mesh.freezeWorldMatrix();return mesh;
}
export function createEnvironment(scene,course){
 const layout=trackScenery(course),meshes=[],materials=[],textures=[];
 const make=(name,hex)=>{const m=new StandardMaterial('scenery '+name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.03,.03,.03);materials.push(m);return m};
 const colors={concrete:'#9c9d94',steel:'#9daeb1',post:'#4a5150',wire:'#6d7777',building:'#dbd9cc',roof:'#374851',window:'#416879',garage:'#333b3e',seat:'#3b657e',doorTrim:'#5a6464',roofVent:'#697678',tyreWall:'#292f30',tyreCap:'#89918e'};
 for(const [name,color] of Object.entries(colors)){
  const items=layout.boxes.filter(x=>x.material===name);if(items.length)meshes.push(batchBoxes(scene,name,make(name,color),items));
 }
 // Shared low-detail tree shapes use thin instances rather than one draw call per tree.
 const trunk=MeshBuilder.CreateCylinder('tree trunks',{height:1,diameterTop:.16,diameterBottom:.28,tessellation:6},scene);
 trunk.material=make('bark','#54483b');meshes.push(trunk);
 const foliage=['#3a5637','#486744','#345943'].map((color,i)=>{
  const mesh=MeshBuilder.CreateIcoSphere('tree canopy '+i,{radius:1,subdivisions:2,flat:false},scene);mesh.material=make('foliage '+i,color);meshes.push(mesh);return mesh;
 });
 const matrix=(mesh,x,y,z,sx,sy,sz,yaw)=>mesh.thinInstanceAdd(Matrix.Compose(new Vector3(sx,sy,sz),Quaternion.RotationYawPitchRoll(yaw,0,0),new Vector3(x,y,z)),false);
 for(const t of layout.trees){
  matrix(trunk,t.x,t.y+t.h*.28,t.z,t.h*.12,t.h*.56,t.h*.12,t.angle);
  const m=foliage[t.tone];
  matrix(m,t.x,t.y+t.h*.7,t.z,t.r,t.h*.32,t.r*.85,t.angle);
  matrix(m,t.x+t.r*.29,t.y+t.h*.87,t.z-t.r*.25,t.r*.62,t.h*.22,t.r*.63,t.angle+.7);
  if(course.id==='alder')matrix(m,t.x-t.r*.45,t.y+t.h*.72,t.z+t.r*.2,t.r*.68,t.h*.24,t.r*.62,t.angle+1.5);
 }
 for(const m of [trunk,...foliage]){if(m.thinInstanceCount){m.thinInstanceBufferUpdated('matrix');m.thinInstanceRefreshBoundingInfo(true);m.freezeWorldMatrix();}else m.setEnabled(false);}
 // Readable original brake boards and start gantry.
 const labels=new Map();
 for(const item of layout.signs){
  const key=item.text;if(!labels.has(key)){
   const tex=new DynamicTexture('sign '+key,{width:512,height:128},scene,true);
   const ctx=tex.getContext();ctx.fillStyle=item.gantry?'#243841':'#e9eee8';ctx.fillRect(0,0,512,128);ctx.fillStyle=item.gantry?'#f0f6f3':'#19272c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 80px Arial';ctx.fillText(key,256,68);tex.update();textures.push(tex);
   const mat=make('sign '+key,'#ffffff');mat.diffuseTexture=tex;mat.emissiveColor=new Color3(.18,.18,.18);mat.backFaceCulling=false;labels.set(key,mat);
  }
  const plane=MeshBuilder.CreatePlane('board '+key,{width:item.gantry?course.width*.72:1.6,height:item.gantry?.72:.75},scene);
  plane.position.set(item.x,item.y+(item.gantry?5.75:1.65),item.z);plane.rotation.y=item.heading+Math.PI;plane.material=labels.get(key);meshes.push(plane);
 }
 let shadow=null;const casters=meshes.filter(m=>['building','roof','tree trunks'].includes(m.name)||m.name.startsWith('tree canopy'));
 return {count:layout.boxes.length+layout.trees.length+layout.signs.length,setShadows(s,on){if(shadow){for(const mesh of casters)shadow.removeShadowCaster(mesh);shadow=null;}if(on){shadow=s;for(const mesh of casters)shadow.addShadowCaster(mesh);}},dispose(){if(shadow)for(const mesh of casters)shadow.removeShadowCaster(mesh);for(const m of meshes)m.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();}};
}
