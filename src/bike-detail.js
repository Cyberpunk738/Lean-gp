import {Color3,DynamicTexture,Texture,VertexBuffer,Mesh,VertexData,StandardMaterial} from '@babylonjs/core';
import {C,clamp} from './physics.js';
// Runtime artwork is original and uses the existing licensed GLB geometry.
// Planar projection is deliberate: no source UVs or branded textures remain.
export function projectedUV(positions,axisU,axisV){
 const u=[],v=[];for(let i=0;i<positions.length;i+=3){u.push(positions[i+axisU]);v.push(positions[i+axisV]);}
 const bounds=a=>a.reduce(([lo,hi],n)=>[Math.min(lo,n),Math.max(hi,n)],[Infinity,-Infinity]), [uMin,uMax]=bounds(u),[vMin,vMax]=bounds(v);
 const uv=new Float32Array(u.length*2);
 for(let i=0;i<u.length;i++){uv[i*2]=(u[i]-uMin)/Math.max(1e-6,uMax-uMin);uv[i*2+1]=(v[i]-vMin)/Math.max(1e-6,vMax-vMin);}
 return uv;
}
export function dashboardValues(bike){
 return {speed:Math.round(Math.max(0,bike.speed)*3.6),gear:Math.max(1,Math.min(6,Math.round(bike.gear))),rpm:clamp(bike.rpm/C.redline,0,1),shift:bike.rpm>=16000,tc:(bike.tc??0)>.03,abs:(bike.abs??0)>.03};
}
function project(mesh,u,v){
 const p=mesh.getVerticesData(VertexBuffer.PositionKind);
 if(!p?.length)return false;
 mesh.makeGeometryUnique?.();
 mesh.setVerticesData(VertexBuffer.UVKind,projectedUV(p,u,v),false);
 return true;
}
function texture(scene,name,w,h){
 const t=new DynamicTexture(name,{width:w,height:h},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
 t.wrapU=Texture.CLAMP_ADDRESSMODE;t.wrapV=Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=4;
 return t;
}
function polygon(ctx,color,points){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
export function createBikeDetails(scene,nodes,paint,color){
 const owned=[],extraMeshes=[],extraMaterials=[];
 const painted=paint?nodes.filter(n=>n.getTotalVertices?.()>0&&n.material===paint):[];
 let livery=false;
 if(painted.length){
  const t=texture(scene,'original P1000 side graphics',1024,512),c=t.getContext();owned.push(t);
  c.fillStyle=color;c.fillRect(0,0,1024,512);
  // Broad angular contrast panels and a thin pearl pinstripe, original livery.
  polygon(c,'#19232b',[[0,340],[265,278],[474,316],[710,182],[1024,136],[1024,512],[0,512]]);
  polygon(c,'#e8e6d9',[[0,321],[270,260],[474,299],[708,164],[1024,117],[1024,136],[710,182],[474,316],[265,278],[0,340]]);
  polygon(c,'#a9182c',[[0,49],[336,0],[635,0],[0,122]]);
  polygon(c,'#f6f4e9',[[684,128],[810,103],[959,50],[1003,43],[852,111],[700,146]]);
  t.update();for(const n of painted)livery=project(n,2,1)||livery;
  paint.albedoColor=Color3.White();paint.albedoTexture=t;
 }
 const instrument=nodes.find(n=>n.getTotalVertices?.()>0&&n.material?.name.includes('Instruments'));
 let dash=null,previous='',last=-Infinity;
 if(instrument){
  dash=texture(scene,'P1000 live LCD',512,256);owned.push(dash);
  // Original gauge model is a tilted panel facing the rider. Fit an inset
  // unlit screen to the measured source plane, slightly proud of its bezel.
  const plane=new Mesh('player instrument LCD inset',scene);plane.parent=instrument;plane.isPickable=false;
  const v=new VertexData(),y0=.877,y1=.936,x=.072;
  const z=y=>-.5947769+(.949449-y)*.3616+.012;
  v.positions=[-x,y0,z(y0), x,y0,z(y0), -x,y1,z(y1), x,y1,z(y1)];
  v.indices=[0,1,2,1,3,2];v.uvs=[0,0,1,0,0,1,1,1];v.normals=[];VertexData.ComputeNormals(v.positions,v.indices,v.normals);v.applyToMesh(plane);
  const mat=new StandardMaterial('P1000 instrument emissive display',scene);mat.disableLighting=true;mat.backFaceCulling=false;mat.specularColor=Color3.Black();mat.diffuseColor=Color3.Black();mat.emissiveColor=Color3.Black();mat.emissiveTexture=dash;plane.material=mat;extraMeshes.push(plane);extraMaterials.push(mat);
 }
 function update(bike,now,force=false){
  if(!dash||(!force&&now-last<83))return false;
  const d=dashboardValues(bike),key=JSON.stringify({...d,rpm:Math.round(d.rpm*24)});
  if(key===previous&&!force)return false;
  previous=key;last=now;
  const c=dash.getContext();c.fillStyle='#10191c';c.fillRect(0,0,512,256);
  c.fillStyle='#6f8285';c.fillRect(9,9,494,238);c.fillStyle='#11191b';c.fillRect(14,14,484,228);
  c.font='bold 19px monospace';c.fillStyle='#b2c4be';c.fillText('P1000',28,38);c.textAlign='right';c.fillText('RPM',482,38);c.textAlign='left';
  for(let i=0;i<24;i++){c.fillStyle=i<d.rpm*24?(i>=21?'#fa6a50':i>=17?'#f2bd58':'#b7e65f'):'#293538';c.fillRect(28+i*19,51,15,24);}
  c.font='bold 88px monospace';c.fillStyle='#ebf2e9';c.fillText(String(d.speed).padStart(3,'0'),28,171);c.font='bold 20px monospace';c.fillText('KM/H',45,204);
  c.strokeStyle='#485756';c.strokeRect(335,91,147,121);c.font='bold 21px monospace';c.fillStyle='#a8b7af';c.fillText('GEAR',375,116);c.font='bold 76px monospace';c.fillStyle=d.shift?'#fa6a50':'#dcead9';c.fillText(String(d.gear),380,192);
  c.font='bold 17px monospace';c.fillStyle=d.tc?'#f2bd58':'#51635e';c.fillText('TC',190,229);c.fillStyle=d.abs?'#f2bd58':'#51635e';c.fillText('ABS',248,229);dash.update();return true;
 }
 return {livery,dash:!!dash,update,dispose(){for(const m of extraMeshes)m.dispose();for(const m of extraMaterials)m.dispose();for(const t of owned)t.dispose();}};
}
