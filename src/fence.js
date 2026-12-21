import {DynamicTexture,StandardMaterial,Mesh,VertexData,Color3} from '@babylonjs/core';
import {profileHeight} from './course.js';
export function buildCatchFence(scene,course){
 const tex=new DynamicTexture('catch fence pattern',{width:128,height:128},scene,true),ctx=tex.getContext();
 ctx.clearRect(0,0,128,128);ctx.strokeStyle='#9aa3a5';ctx.lineWidth=4;
 for(let j=-128;j<=256;j+=64){ctx.beginPath();ctx.moveTo(j,0);ctx.lineTo(j+128,128);ctx.stroke();ctx.beginPath();ctx.moveTo(j,0);ctx.lineTo(j-128,128);ctx.stroke();}
 tex.hasAlpha=true;tex.update();tex.anisotropicFilteringLevel=8;
 const mat=new StandardMaterial('catch fence steel mesh',scene);mat.diffuseTexture=tex;mat.diffuseColor=Color3.White();mat.emissiveColor=new Color3(.06,.06,.06);mat.specularColor=new Color3(.15,.15,.15);mat.backFaceCulling=false;mat.alphaCutOff=.42;mat.transparencyMode=1;mat.useAlphaFromDiffuseTexture=true;
 const meshes=[];
 for(const side of [-1,1]){
  const pts=course.pts,p=[],uv=[],indices=[],normals=[],q=side*(course.width/2+7.55);
  for(let i=0;i<pts.length;i++){
   const a=pts[i===0?pts.length-2:i-1],b=pts[i===pts.length-1?1:i+1],c=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,profile=course.profile[i],y=profileHeight(course,profile,q);
   for(const h of [.76,2.15]){p.push(c.x+dz/len*q,y+h,c.z-dx/len*q);uv.push(profile.s/.52,h/.52);}
   if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
  }
  VertexData.ComputeNormals(p,indices,normals);const d=new VertexData();d.positions=p;d.uvs=uv;d.indices=indices;d.normals=normals;
  const m=new Mesh('catch fence '+side,scene);d.applyToMesh(m);m.material=mat;m.isPickable=false;m.freezeWorldMatrix();meshes.push(m);
 }
 return {meshes,setEnabled(on){for(const m of meshes)m.setEnabled(on);},dispose(){for(const m of meshes)m.dispose();mat.dispose();tex.dispose();}};
}
