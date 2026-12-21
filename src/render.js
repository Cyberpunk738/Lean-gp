import { Engine, Scene, Vector3, Color3, Color4, FreeCamera, HemisphericLight, DirectionalLight, ShadowGenerator, StandardMaterial, DynamicTexture, MeshBuilder, Mesh, TransformNode, VertexData } from '@babylonjs/core';
import {nextResolutionScale} from './performance.js';
import { createEnvironment } from './environment.js';
import { roadMaterial,createSky } from './track-materials.js';
import { loadRaceModels, mountRaceModels } from './models.js';
import {createPoseState,updatePose} from './rider-pose.js';
import { clamp, damp } from './physics.js';
import {makeRoute,routePoint,wrapAngle} from './race.js';

const col=hex=>Color3.FromHexString(hex);
export function createRenderer(canvas){
 const engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true},true);
 const scene=new Scene(engine);scene.clearColor=new Color4(.66,.76,.82,1);scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.0013;scene.fogColor=new Color3(.66,.76,.82);
 const camera=new FreeCamera('chase',new Vector3(0,4,-9),scene);camera.minZ=.15;camera.maxZ=2200;camera.fov=.83;
 const hemi=new HemisphericLight('sky fill',new Vector3(.25,1,.3),scene);hemi.intensity=.65;hemi.groundColor=col('#69786A');
 const sun=new DirectionalLight('sun',new Vector3(-.55,-1,.4),scene);sun.intensity=1.0;sun.position=new Vector3(20,35,-10);
 const shadows=new ShadowGenerator(1024,sun);shadows.usePercentageCloserFiltering=true;shadows.bias=.001;
 const mat=(name,hex,shine=.05)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=col(hex);m.specularColor=new Color3(shine,shine,shine);return m};
 const asphalt=mat('test asphalt','#555b5c'), grass=mat('terrain','#4b5942'),gravel=mat('runoff','#81796b'),white=mat('paint','#eae9dc'),dark=mat('rubber','#202326'),metal=mat('machined alloy','#808c93',.4),body=mat('P1000 proxy','#ad262b',.36),visor=mat('visor','#283c48',.7),suit=mat('suit','#293030'),helmet=mat('helmet','#eaece5',.3),red=mat('marker red','#b84b37');
 // Original tileable diagnostic materials. Replaced by validated PBR maps in production.
 function grain(name,base,variance){
   const t=new DynamicTexture(name,{width:256,height:256},scene,true);const ctx=t.getContext(),pixels=ctx.createImageData(256,256);let seed=719;
   const rgb=base.match(/\w\w/g).map(x=>parseInt(x,16));
   for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=(seed/4294967296-.5)*variance;for(let k=0;k<3;k++)pixels.data[i+k]=clamp(rgb[k]+noise,0,255);pixels.data[i+3]=255}
   ctx.putImageData(pixels,0,0);t.wrapU=1;t.wrapV=1;t.update();return t
 }
 const asphaltMaps=roadMaterial(scene,asphalt,'asphalt','494e50',35);
 const gravelMaps=roadMaterial(scene,gravel,'gravel','887e70',65);
 const sky=createSky(scene);
 grass.diffuseTexture=grain('grass detail','abb59a',40);grass.diffuseTexture.uScale=500;grass.diffuseTexture.vScale=500;
 const terrain=MeshBuilder.CreateGround('terrain',{width:3000,height:3000},scene);terrain.position.y=-.15;terrain.material=grass;terrain.receiveShadows=true;
 const root=new TransformNode('motorcycle position',scene);const roll=new TransformNode('lean pivot',scene);roll.parent=root;
 function box(name,w,h,d,x,y,z,m,parent=roll){const o=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);o.position.set(x,y,z);o.material=m;o.parent=parent;shadows.addShadowCaster(o);return o}
 function sphere(name,sx,sy,sz,x,y,z,m,parent=roll){const o=MeshBuilder.CreateSphere(name,{diameter:1,segments:14},scene);o.scaling.set(sx,sy,sz);o.position.set(x,y,z);o.material=m;o.parent=parent;shadows.addShadowCaster(o);return o}
 function rod(name,a,b,r,m,parent=roll){const va=Vector3.FromArray(a),vb=Vector3.FromArray(b),d=vb.subtract(va);const o=MeshBuilder.CreateCylinder(name,{height:d.length(),diameter:r*2,tessellation:10},scene);o.position=va.add(vb).scale(.5);// align cylinder Y axis
  const up=Vector3.Up(); const unit=d.normalize(); const axis=Vector3.Cross(up,unit); if(axis.length()>1e-6)o.rotate(axis.normalize(),Math.acos(clamp(Vector3.Dot(up,unit),-1,1)));else if(unit.y<0)o.rotation.x=Math.PI;
  o.material=m;o.parent=parent;shadows.addShadowCaster(o);return o}
 const wheels=[];
 for(const [i,z] of [-.725,.725].entries()){
 const pivot=new TransformNode('axle '+i,scene);pivot.parent=roll;pivot.position.set(0,.325,z);wheels.push(pivot);
 const tire=MeshBuilder.CreateTorus('tire '+i,{diameter:.51,thickness:.14,tessellation:32},scene);tire.rotation.z=Math.PI/2;tire.material=dark;tire.parent=pivot;shadows.addShadowCaster(tire);
 const rim=MeshBuilder.CreateCylinder('rim '+i,{diameter:.44,height:.105,tessellation:24},scene);rim.rotation.z=Math.PI/2;rim.material=metal;rim.parent=pivot;
 const hub=MeshBuilder.CreateCylinder('hub '+i,{diameter:.13,height:.25,tessellation:16},scene);hub.rotation.z=Math.PI/2;hub.material=dark;hub.parent=pivot;
 for(let k=0;k<5;k++){const a=k*Math.PI*2/5;rod('spoke',[0,0,0],[0,.195*Math.cos(a),.195*Math.sin(a)],.013,dark,pivot)}
 }
 for(const side of [-1,1]){
 rod('fork',[side*.10,.325,.725],[side*.10,.86,.45],.045,metal);
 rod('swingarm',[side*.16,.325,-.725],[side*.16,.57,-.04],.048,metal);
 rod('frame',[side*.17,.56,-.15],[side*.13,.8,.38],.05,metal);
 }
 sphere('engine',.45,.49,.58,0,.53,0,dark);
 sphere('tank',.47,.32,.66,0,.83,.10,body);
 sphere('front fairing',.49,.46,.57,0,.74,.48,body);
 sphere('tail',.38,.24,.65,0,.81,-.54,body);
 box('seat',.30,.08,.34,0,.84,-.30,dark);
 sphere('windscreen',.30,.22,.30,0,.99,.57,visor);
 rod('bar',[-.32,.91,.38],[.32,.91,.38],.025,metal);
 // Diagnostic humanoid proxy, not a production character.
 const rider=new TransformNode('rider shift',scene);rider.parent=roll;rider.position.set(0,.90,-.27);
 sphere('hips',.34,.26,.26,0,.07,0,suit,rider);
 sphere('torso',.35,.48,.28,0,.31,.17,suit,rider).rotation.x=.65;
 sphere('helmet',.25,.29,.30,0,.55,.36,helmet,rider);
 sphere('visor',.22,.12,.11,0,.55,.495,visor,rider);
 for(const side of [-1,1]){
 rod('upper leg',[side*.12,.06,0],[side*.27,-.22,.16],.085,suit,rider);
 rod('lower leg',[side*.27,-.22,.16],[side*.16,-.42,-.05],.068,suit,rider);
 sphere('boot',.13,.13,.26,side*.16,-.42,0,dark,rider);
 rod('upper arm',[side*.14,.39,.19],[side*.26,.15,.30],.063,suit,rider);
 rod('forearm',[side*.26,.15,.30],[side*.31,.02,.65],.052,suit,rider);
 }
 const proxyNodes=roll.getChildren().slice();
 let assets=null,playerModel=null,opponents=[],quality='balanced',scaling=1,lastScaleCheck=0;
 canvas.dataset.models='loading';
 loadRaceModels(scene).then(bundle=>{
  assets=bundle;playerModel=mountRaceModels(bundle,roll,'player','#CF293D',shadows);
  proxyNodes.forEach(n=>{n.setEnabled(false);for(const m of [n,...n.getDescendants()])if(m.getTotalVertices?.()>0)shadows.removeShadowCaster(m)});
  for(const o of opponents)upgradeOpponent(o);
  canvas.dataset.poseTracks=String(playerModel.poseTracks);canvas.dataset.models='ready';canvas.dataset.modelOpponents=String(opponents.filter(o=>o.model).length);
 }).catch(error=>{canvas.dataset.models='fallback';console.warn('Race models unavailable; diagnostic geometry retained.',error)});
 function upgradeOpponent(o){
  try{const model=mountRaceModels(assets,o.bank,'ai'+o.entry.id,o.entry.color,null);o.proxyNodes.forEach(n=>n.setEnabled(false));o.model=model;canvas.dataset.modelOpponents=String(opponents.filter(o=>o.model).length);}catch(err){console.warn('AI asset fallback',err)}
 }
 function setQuality(level){quality=level;scaling=level==='performance'?2.15:level==='quality'?1:opponents.length?1.4:1;engine.setHardwareScalingLevel(scaling);canvas.dataset.resolutionScale=scaling.toFixed(2);lastScaleCheck=performance.now();shadows.usePercentageCloserFiltering=level!=='performance';sun.shadowEnabled=level!=='performance';asphalt.bumpTexture=level==='performance'?null:asphaltMaps.normal;gravel.bumpTexture=level==='performance'?null:gravelMaps.normal;sky.setEnabled(level!=='performance')}
 function setOpponents(entries){
   for(const o of opponents){o.model?.dispose();o.root.dispose(false,false);o.color.dispose()}opponents=[];canvas.dataset.modelOpponents='0';
   setQuality(quality);
   for(const entry of entries){
     const clone=new TransformNode('opponent '+entry.id,scene);
     const bank=new TransformNode('opponent lean '+entry.id,scene);bank.parent=clone;
     const tint=body.clone('livery '+entry.id);tint.diffuseColor=col(entry.color);
     const axleNodes=[];
     for(const z of [-.725,.725]){
       const axle=new TransformNode('opponent axle',scene);axle.parent=bank;axle.position.set(0,.325,z);axleNodes.push(axle);
       const tire=MeshBuilder.CreateTorus('opponent tire',{diameter:.51,thickness:.14,tessellation:16},scene);tire.rotation.z=Math.PI/2;tire.material=dark;tire.parent=axle;
     }
     const shapes=[['bike',.46,.45,1.25,0,.62,0,tint],['front',.40,.42,.54,0,.78,.55,tint],['tail',.33,.25,.57,0,.78,-.52,tint],['rider',.36,.55,.48,0,1.01,-.12,suit],['helmet',.26,.29,.30,0,1.30,.17,helmet]];
     for(const [name,sx,sy,sz,x,y,z,m] of shapes){const mesh=MeshBuilder.CreateSphere('opponent '+name,{diameter:1,segments:8},scene);mesh.scaling.set(sx,sy,sz);mesh.position.set(x,y,z);mesh.material=m;mesh.parent=bank}
     const o={entry,root:clone,bank,axleNodes,color:tint,proxyNodes:bank.getChildren().slice()};opponents.push(o);if(assets)upgradeOpponent(o);
   }
   setQuality(quality);
 }
 function updateOpponents(player){
   for(const o of opponents){
     const b=o.entry.bike;
     o.root.setEnabled(o.entry.finish===null&&Math.hypot(b.x-player.x,b.z-player.z)<420);
     o.root.position.set(b.x,.018,b.z);o.root.rotation.y=b.heading;
     if(o.bank)o.bank.rotation.z=-b.lean;
     for(const axle of o.axleNodes)axle.rotation.x=b.wheelAngle;o.model?.spin(b.wheelAngle,b.steeringAngle);
   }
 }
 let trackMeshes=[],environment=null;
 function ribbon(course,lateralA,lateralB,y,material,name){
 const pos=[],idx=[],normals=[],uvs=[],pts=course.pts;let distance=0;
 for(let i=0;i<pts.length;i++){
 const p=pts[i],a=pts[i===0?(course.closed?pts.length-2:0):i-1],b=pts[i===pts.length-1?(course.closed?1:i):i+1];
 let dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
 if(i)distance+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);
 for(const q of [lateralA,lateralB]){pos.push(p.x+dz*q,y,p.z-dx*q);uvs.push(q/4,distance/4)}
 if(i){const j=2*i;idx.push(j-2,j,j-1,j-1,j,j+1)}
 }
 for(let i=0;i<pos.length;i+=3)normals.push(0,1,0);const data=new VertexData();data.positions=pos;data.indices=idx;data.normals=normals;data.uvs=uvs;const mesh=new Mesh(name,scene);data.applyToMesh(mesh);mesh.material=material;mesh.material.backFaceCulling=false;mesh.receiveShadows=true;trackMeshes.push(mesh);
 }
 function marker(x,z,w,d,m,y=.012){const b=MeshBuilder.CreateBox('track marker',{width:w,height:.018,depth:d},scene);b.position.set(x,y,z);b.material=m;trackMeshes.push(b);return b}
 function setCourse(course){
 trackMeshes.forEach(m=>m.dispose());trackMeshes=[];environment?.dispose();environment=createEnvironment(scene,course);canvas.dataset.sceneryCount=String(environment.count);
 const half=course.width/2;
 ribbon(course,-half-5,half+5,-.065,gravel,'gravel shoulder');
 ribbon(course,-half,half,0,asphalt,'surface');
 for(const side of [-1,1])ribbon(course,side*half-.11,side*half+.11,.025,white,'boundary paint');
 if(course.id==='straight'){
 for(let z=0;z<=1000;z+=100){marker(0,z,course.width-.5,.18,white);for(const side of [-1,1]){marker(side*(half+1),z,.55,1.4,red,.10)}}
 for(let z=25;z<1050;z+=25)marker(0,z,.10,4,white);
 }else{
 // Real race courses have no dashed centerline. Use grid and edge markings only.
 const route=makeRoute(course);
 for(let i=0;i<16;i++){const p=routePoint(route,0,-half+(i+.5)*course.width/16);const m=marker(p.x,p.z,course.width/16,.9,i%2===0?white:dark,.045);m.rotation.y=p.heading}
 // At curving portions, lay alternating paint blocks as a kerb reference.
 if(course.id==='alder'||course.id==='oval'){
  const blocks=[];
  for(let s=3;s<route.total-3;s+=2.7){
   const a=routePoint(route,s-3),b=routePoint(route,s+3),k=wrapAngle(b.heading-a.heading);
   if(Math.abs(k)<.055)continue;
   const side=k>0?1:-1,p=routePoint(route,s,side*(half+.50));const m=marker(p.x,p.z,.8,2.65,Math.floor(s/2.7)%2?red:white,.052);m.rotation.y=p.heading;blocks.push(m)
  }
  // Merge same-material kerbs into two draw calls.
  for(const material of [red,white]){const group=blocks.filter(m=>m.material===material);if(group.length){const merged=Mesh.MergeMeshes(group,true,true,undefined,false,true);trackMeshes=trackMeshes.filter(m=>!group.includes(m));if(merged)trackMeshes.push(merged)}}
 }
 if(course.id==='oval')for(let i=0;i<8;i++){const row=Math.floor(i/2);const x=(i%2===0?-1:1)*2.6,z=30+row*8;const m=marker(x,z,.9,.15,white,.045);marker(x-.45,z-.75,.10,1.5,white,.045);marker(x+.45,z-.75,.10,1.5,white,.045)}
 }
 }
 let cameraMode=0;const poseState=createPoseState();
 function update(s,dt,instant=false){
 updatePose(poseState,s,dt,instant);
 root.position.set(s.x,.018+Math.abs(poseState.pitch)*.725,s.z);root.rotation.y=s.heading;roll.rotation.z=-s.lean;roll.rotation.x=poseState.pitch;
 canvas.dataset.riderLean=poseState.lean.toFixed(3);canvas.dataset.riderStance=poseState.stance.toFixed(3);
 playerModel?.pose(poseState.lean,poseState.stance);
 playerModel?.spin(s.wheelAngle,s.steeringAngle);wheels[0].rotation.x=s.wheelAngle;wheels[1].rotation.x=s.wheelAngle;rider.position.x=Math.sin(s.lean)*.08;
 const forward=new Vector3(Math.sin(s.heading),0,Math.cos(s.heading));const target=root.position.add(forward.scale(cameraMode===1?12:3.7)).add(new Vector3(0,cameraMode===1?1.15:1.15,0));
 const pos=root.position.add(forward.scale(cameraMode===1?.58:-5.1-s.speed*.009)).add(new Vector3(0,cameraMode===1?1.26:2.62,0));
 const a=instant?1:1-Math.exp(-7*dt);camera.position=Vector3.Lerp(camera.position,pos,a);camera.setTarget(target);camera.fov=damp(camera.fov,.82+clamp(s.speed/95,0,1)*.22,3,dt);
 for(const m of [sun])m.position=root.position.add(new Vector3(20,35,-10));
 updateOpponents(s);
 const now=performance.now();if(quality==='balanced'&&now-lastScaleCheck>2200){lastScaleCheck=now;const next=nextResolutionScale(scaling,engine.getFps());if(next!==scaling){scaling=next;engine.setHardwareScalingLevel(next);canvas.dataset.resolutionScale=next.toFixed(2);}}
 scene.render();
 }
 window.addEventListener('resize',()=>engine.resize());
 return {engine,scene,setCourse,setOpponents,setQuality,update,toggleCamera(){cameraMode=1-cameraMode;return cameraMode?'ONBOARD':'CHASE'}};
}
