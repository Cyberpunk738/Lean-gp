import { Engine, Scene, CubeTexture, Vector3, Color3, Color4, FreeCamera, HemisphericLight, DirectionalLight, ShadowGenerator, StandardMaterial, DynamicTexture, MeshBuilder, Mesh, TransformNode, VertexData, ParticleSystem } from '@babylonjs/core';
import {dustRate} from './surface-effects.js';
import {nextResolutionScale} from './performance.js';
import { createEnvironment } from './environment.js';
import {kerbGeometry} from './track-layout.js';
import { roadMaterial,createSky,scannedSurface } from './track-materials.js';
import { loadRaceModels, mountRaceModels } from './models.js';
import {chassisContact} from './suspension.js';
import {detachedRiderFrame,approachRiderFrame,riderSlideSpeed} from './crash-dynamics.js';
import {remountFrame} from './remount.js';
import {createPoseState,updatePose} from './rider-pose.js';
import { clamp, damp } from './physics.js';
import {roadAt,profileHeight,runoffWidth} from './course.js';
import {makeRoute,routePoint,wrapAngle} from './race.js';

const col=hex=>Color3.FromHexString(hex);
export function createRenderer(canvas){
 const engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true},true);
 const scene=new Scene(engine);scene.clearColor=new Color4(.66,.76,.82,1);scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.00105;scene.fogColor=new Color3(.66,.76,.82);
 const camera=new FreeCamera('chase',new Vector3(0,4,-9),scene);camera.minZ=.15;camera.maxZ=2200;camera.fov=.83;
 const hemi=new HemisphericLight('sky fill',new Vector3(.25,1,.3),scene);hemi.intensity=.62;hemi.diffuse=col('#E5F0FF');hemi.groundColor=col('#727B65');
 const sun=new DirectionalLight('sun',new Vector3(-.49,-.84,-.36),scene);sun.intensity=1.13;sun.diffuse=col('#FFF1DA');sun.position=new Vector3(20,35,-10);
 scene.imageProcessingConfiguration.contrast=1.08;scene.imageProcessingConfiguration.exposure=.98;
 const shadows=new ShadowGenerator(1024,sun);shadows.usePercentageCloserFiltering=true;shadows.bias=.001;
 const mat=(name,hex,shine=.05)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=col(hex);m.specularColor=new Color3(shine,shine,shine);return m};
 const asphalt=mat('test asphalt','#555b5c'), grass=mat('terrain','#4b5942'),gravel=mat('runoff','#81796b'),white=mat('paint','#eae9dc'),dark=mat('rubber','#202326'),metal=mat('machined alloy','#808c93',.4),body=mat('P1000 proxy','#ad262b',.36),visor=mat('visor','#283c48',.7),suit=mat('suit','#293030'),helmet=mat('helmet','#eaece5',.3),red=mat('marker red','#b84b37'),runoff=mat('painted runoff','#42685a'),rubber=mat('rubber deposits','#25292a');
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
 const outdoor=CubeTexture.CreateFromPrefilteredData(import.meta.env.BASE_URL+'assets/scenery/kloppenheim_03.env',scene);outdoor.name='Kloppenheim 03 IBL';scene.environmentTexture=outdoor;scene.environmentIntensity=.65;canvas.dataset.environmentMap='loading';outdoor.onLoadObservable.addOnce(()=>canvas.dataset.environmentMap='ready');
 grass.diffuseTexture=grain('grass detail','abb59a',40);
 const surfaceSets={asphalt:scannedSurface(scene,asphalt,'asphalt_floor','#8298b1'),gravel:scannedSurface(scene,gravel,'gravelly_sand','#d7cfc1'),grass:scannedSurface(scene,grass,'leafy_grass','#91ac79')};
 canvas.dataset.surfaceMaps='loading';
 Promise.all(Object.values(surfaceSets).map(x=>x.promise)).then(()=>{canvas.dataset.surfaceMaps='ready';applySurfaceMaterials();}).catch(error=>{canvas.dataset.surfaceMaps='fallback';console.warn('Scan textures unavailable',error)});
 const terrain=MeshBuilder.CreateGround('distant terrain',{width:3000,height:3000},scene);terrain.position.y=-20;terrain.material=grass;terrain.receiveShadows=true;terrain.metadata={surface:'grass'};
 // Faint feathered rubber trace, just a surface-wear cue, not a driving assist.
 const rubberTex=new DynamicTexture('rubber feather',{width:128,height:16},scene,true);const rc=rubberTex.getContext(),g=rc.createLinearGradient(0,0,128,0);
 g.addColorStop(0,'rgba(30,32,32,0)');g.addColorStop(.3,'rgba(30,32,32,.30)');g.addColorStop(.5,'rgba(30,32,32,.42)');g.addColorStop(.7,'rgba(30,32,32,.30)');g.addColorStop(1,'rgba(30,32,32,0)');rc.fillStyle=g;rc.fillRect(0,0,128,16);rubberTex.hasAlpha=true;rubberTex.update();rubber.diffuseTexture=rubberTex;rubber.useAlphaFromDiffuseTexture=true;rubber.alpha=.55;rubber.specularColor=Color3.Black();
 // Soft contact occlusion complements the moving sun shadow, including in
 // Performance mode where dynamic shadows are disabled.
 const contactTexture=new DynamicTexture('tyre contact occlusion',{width:128,height:128},scene,true);
 const shadowCtx=contactTexture.getContext(),radial=shadowCtx.createRadialGradient(64,64,0,64,64,64);
 radial.addColorStop(0,'rgba(8,10,10,.70)');radial.addColorStop(.30,'rgba(8,10,10,.44)');radial.addColorStop(1,'rgba(8,10,10,0)');
 shadowCtx.fillStyle=radial;shadowCtx.fillRect(0,0,128,128);contactTexture.hasAlpha=true;contactTexture.update();
 const contactMat=new StandardMaterial('contact occlusion',scene);contactMat.diffuseTexture=contactTexture;contactMat.useAlphaFromDiffuseTexture=true;contactMat.disableLighting=true;contactMat.emissiveColor=Color3.Black();contactMat.specularColor=Color3.Black();contactMat.transparencyMode=2;contactMat.disableDepthWrite=true;
 const contactShadows=[-.7155,.7195,0].map((d,i)=>{const mesh=MeshBuilder.CreateGround('contact patch '+i,{width:i===2?.95:.35,height:i===2?1.8:.48},scene);mesh.material=contactMat;mesh.isPickable=false;return {mesh,d};});
 // Low-cost original dust sprite; loose surface feedback independent of PBR.
 const dustTexture=new DynamicTexture('runoff dust sprite',{width:64,height:64},scene,false);
 const dc=dustTexture.getContext(),dg=dc.createRadialGradient(32,32,1,32,32,30);
 dg.addColorStop(0,'rgba(255,255,255,.8)');dg.addColorStop(.35,'rgba(255,255,255,.48)');dg.addColorStop(1,'rgba(255,255,255,0)');
 dc.clearRect(0,0,64,64);dc.fillStyle=dg;dc.fillRect(0,0,64,64);dustTexture.hasAlpha=true;dustTexture.update();
 const dust=new ParticleSystem('rear tyre loose surface dust',96,scene);
 dust.particleTexture=dustTexture;dust.emitter=Vector3.Zero();dust.emitRate=0;
 dust.minSize=.20;dust.maxSize=.62;dust.minLifeTime=.35;dust.maxLifeTime=.80;
 dust.minEmitPower=.55;dust.maxEmitPower=2.3;dust.updateSpeed=.018;dust.gravity=new Vector3(0,-.20,0);
 dust.color1=new Color4(.70,.58,.43,.42);dust.color2=new Color4(.82,.72,.57,.25);dust.colorDead=new Color4(.70,.58,.43,0);
 dust.blendMode=ParticleSystem.BLENDMODE_STANDARD;dust.start();
 const riderShadow=MeshBuilder.CreateGround('recovery rider shadow',{width:1.15,height:1.1},scene);riderShadow.material=contactMat;riderShadow.isPickable=false;riderShadow.setEnabled(false);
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
 let assets=null,playerModel=null,opponents=[],nearDetail=null,detailEntry=null,detailChanged=0,quality='balanced',scaling=1,lastScaleCheck=0;const detailPose=createPoseState();
 canvas.dataset.models='loading';
 loadRaceModels(scene).then(bundle=>{
  assets=bundle;playerModel=mountRaceModels(bundle,roll,'player','#CF293D',shadows);
  proxyNodes.forEach(n=>{n.setEnabled(false);for(const m of [n,...n.getDescendants()])if(m.getTotalVertices?.()>0)shadows.removeShadowCaster(m)});
  for(const o of opponents)upgradeOpponent(o);
  canvas.dataset.dashboard=playerModel.detailReady?'ready':'fallback';canvas.dataset.livery=playerModel.liveryReady?'ready':'fallback';
  canvas.dataset.poseTracks=String(playerModel.poseTracks);canvas.dataset.contactChains=String(playerModel.contactChains);canvas.dataset.models='ready';canvas.dataset.modelOpponents=String(opponents.filter(o=>o.model).length);
 }).catch(error=>{canvas.dataset.models='fallback';console.warn('Race models unavailable; diagnostic geometry retained.',error)});
 function upgradeOpponent(o){
  try{const model=mountRaceModels(assets,o.bank,'ai'+o.entry.id,o.entry.color,null);o.proxyNodes.forEach(n=>n.setEnabled(false));o.model=model;canvas.dataset.modelOpponents=String(opponents.filter(o=>o.model).length);}catch(err){console.warn('AI asset fallback',err)}
 }
 function setQuality(level){quality=level;scaling=level==='performance'?2.15:level==='quality'?1:opponents.length?1.45:1.15;engine.setHardwareScalingLevel(scaling);canvas.dataset.resolutionScale=scaling.toFixed(2);lastScaleCheck=performance.now();shadows.usePercentageCloserFiltering=level!=='performance';sun.shadowEnabled=level!=='performance';applySurfaceMaterials();sky.setEnabled(true);scene.environmentTexture=level==='performance'?null:outdoor;environment?.setShadows(shadows,level==='quality');environment?.setQuality(level)}
 function setOpponents(entries){
   nearDetail?.dispose();nearDetail=null;detailEntry=null;for(const o of opponents){o.model?.dispose();o.root.dispose(false,false);o.shadow?.dispose();o.color.dispose()}opponents=[];canvas.dataset.modelOpponents='0';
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
     const shadow=MeshBuilder.CreateGround('opponent contact shadow',{width:1.05,height:2.05},scene);shadow.material=contactMat;shadow.isPickable=false;shadow.setEnabled(false);
     const o={entry,root:clone,bank,axleNodes,color:tint,shadow,proxyNodes:bank.getChildren().slice()};opponents.push(o);if(assets)upgradeOpponent(o);
   }
   setQuality(quality);
 }
 function updateOpponents(player,dt){
   // One nearby full animated opponent in Quality mode, or Balanced when
   // measured rendering headroom permits. All other riders use the baked LOD.
   const now=performance.now(),eligible=quality==='quality'||(quality==='balanced'&&engine.getFps()>40&&scaling<1.65);
   if(detailEntry&&(!eligible||detailEntry.entry.finish!==null||Math.hypot(detailEntry.entry.bike.x-player.x,detailEntry.entry.bike.z-player.z)>31)){detailEntry.model?.setEnabled(true);nearDetail?.setEnabled(false);detailEntry=null;}
   if(eligible&&assets&&now-detailChanged>550){
    detailChanged=now;
    const close=opponents.filter(o=>o.model&&o.entry.finish===null).sort((a,b)=>Math.hypot(a.entry.bike.x-player.x,a.entry.bike.z-player.z)-Math.hypot(b.entry.bike.x-player.x,b.entry.bike.z-player.z))[0];
    if(close&&Math.hypot(close.entry.bike.x-player.x,close.entry.bike.z-player.z)<23&&close!==detailEntry){
     if(detailEntry)detailEntry.model?.setEnabled(true);
     if(!nearDetail)nearDetail=mountRaceModels(assets,close.bank,'detail-ai',close.entry.color,null,true);
     else {nearDetail.reparent(close.bank);nearDetail.setColor(close.entry.color);}
     close.model.setEnabled(false);nearDetail.setEnabled(true);detailEntry=close;
    }
   }
   canvas.dataset.detailedOpponent=detailEntry?String(detailEntry.entry.id):'none';
   for(const o of opponents){
     const b=o.entry.bike;
     const visible=o.entry.finish===null&&Math.hypot(b.x-player.x,b.z-player.z)<420;o.root.setEnabled(visible);o.shadow.setEnabled(visible&&Math.hypot(b.x-player.x,b.z-player.z)<150);if(!visible)continue;
     const road=activeCourse?roadAt(activeCourse,b.x,b.z,b.heading):{height:0,grade:0};const c=chassisContact(b.lean,road.bank??0,b.frontTravel,b.rearTravel);o.root.position.set(b.x,road.height+.008+(b.crashed?Math.max(.20,c.heave):c.heave),b.z);o.root.rotation.y=b.heading;o.root.rotation.x=-road.grade;
     o.shadow.position.set(b.x,road.height+.014,b.z);o.shadow.rotation.set(-road.grade,b.heading,-(road.bank??0));
     if(o.bank){o.bank.rotation.z=-b.lean;o.bank.rotation.x=c.pitch;}o.model?.suspension(c.offset);
     for(const axle of o.axleNodes)axle.rotation.x=b.wheelAngle;o.model?.spin(b.wheelAngle,b.steeringAngle);
     if(o===detailEntry&&nearDetail){updatePose(detailPose,b,dt);nearDetail.pose(detailPose.lean,detailPose.stance,detailPose.look);nearDetail.suspension(c.offset);nearDetail.spin(b.wheelAngle,b.steeringAngle);nearDetail.lockContacts(b.steeringAngle);}
   }
 }
 let trackMeshes=[],environment=null,activeCourse=null;
 function applySurfaceMaterials(){
  for(const mesh of [terrain,...trackMeshes]){
   const kind=mesh.metadata?.surface,pack=surfaceSets[kind];if(!pack)continue;
   mesh.material=pack.ready&&quality!=='performance'?pack.pbr:pack.standard;
   if(!pack.ready)pack.standard.bumpTexture=quality==='performance'?null:(kind==='asphalt'?asphaltMaps.normal:kind==='gravel'?gravelMaps.normal:null);
  }
 }
 function ribbon(course,lateralA,lateralB,y,material,name,{uv=4,surface=null,from=0,to=Infinity,normalized=false}={}){
  const pos=[],idx=[],normals=[],uvs=[],pts=course.pts;let count=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],profile=course.profile[i];if(profile.s<from||profile.s>to)continue;
   const a=pts[i===0?(course.closed?pts.length-2:0):i-1],b=pts[i===pts.length-1?(course.closed?1:i):i+1];
   let dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
   const bounds=[lateralA,lateralB].map(value=>typeof value==='function'?value(profile,i):value);
   for(let k=0;k<2;k++){const q=bounds[k];pos.push(p.x+dz*q,profileHeight(course,profile,q)+y,p.z-dx*q);uvs.push(normalized?k:q/uv,profile.s/uv);}
   if(count){const j=2*count;idx.push(j-2,j-1,j,j-1,j+1,j)}count++;
  }
  if(count<2)return;
  VertexData.ComputeNormals(pos,idx,normals);
  const data=new VertexData();data.positions=pos;data.indices=idx;data.normals=normals;data.uvs=uvs;
  const mesh=new Mesh(name,scene);data.applyToMesh(mesh);mesh.material=material;mesh.material.backFaceCulling=false;mesh.receiveShadows=true;mesh.metadata={surface};mesh.freezeWorldMatrix();trackMeshes.push(mesh);return mesh;
 }
 function marker(x,z,w,d,m,y=.012,heading=0){
  const b=MeshBuilder.CreateBox('track marker',{width:w,height:.018,depth:d},scene),r=roadAt(activeCourse,x,z,heading);
  b.position.set(x,r.height+y,z);b.rotation.set(-r.grade,heading,r.bank*-1);b.material=m;trackMeshes.push(b);return b;
 }
 function landscape(course){
  if(course.id!=='alder'){
   const m=MeshBuilder.CreateGround('level landscape',{width:3000,height:3000,subdivisions:1},scene);m.position.y=-.15;m.material=grass;m.receiveShadows=true;m.metadata={surface:'grass'};
   const uv=m.getVerticesData('uv');for(let i=0;i<uv.length;i++)uv[i]*=1500;m.updateVerticesData('uv',uv);trackMeshes.push(m);return;
  }
  const hills=MeshBuilder.CreateGround('distant rolling hills',{width:3000,height:3000,subdivisions:66,updatable:true},scene);hills.position.set(310,-15,290);
  const verts=hills.getVerticesData('position'),huv=hills.getVerticesData('uv'),hind=hills.getIndices(),hnorm=[];
  for(let i=0;i<verts.length;i+=3){const x=verts[i],z=verts[i+2],r=Math.hypot(x,z),t=clamp((r-560)/340,0,1);verts[i+1]=t*(27+12*Math.sin(x*.0057)*Math.cos(z*.0046)+9*Math.sin((x+z)*.006));}
  for(let i=0;i<huv.length;i++)huv[i]*=1100;
  VertexData.ComputeNormals(verts,hind,hnorm);hills.updateVerticesData('position',verts);hills.updateVerticesData('uv',huv);hills.updateVerticesData('normal',hnorm);hills.material=grass;hills.metadata={surface:'grass'};hills.freezeWorldMatrix();trackMeshes.push(hills);
  const xs=course.pts.map(p=>p.x),zs=course.pts.map(p=>p.z),minX=Math.min(...xs)-160,maxX=Math.max(...xs)+160,minZ=Math.min(...zs)-160,maxZ=Math.max(...zs)+160;
  const nx=Math.ceil((maxX-minX)/11),nz=Math.ceil((maxZ-minZ)/11),p=[],u=[],idx=[],norm=[],colors=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const x=minX+(maxX-minX)*i/nx,z=minZ+(maxZ-minZ)*j/nz,r=roadAt(course,x,z);
   // Leave the finely sampled road and verge above the coarse terrain grid.
   const clearance=.12+.68*(1-clamp((r.distance-course.width/2-19)/24,0,1));
   p.push(x,r.height-clearance,z);u.push(x/2,z/2);
   const variation=.89+.09*Math.sin(x*.019+z*.013)*Math.cos(z*.023)+.035*Math.sin(x*.065-z*.041);
   colors.push(variation,variation+.025,variation-.02,1);
   if(i&&j){const k=j*(nx+1)+i;idx.push(k-nx-2,k-nx-1,k-1,k-nx-1,k,k-1);}
  }
  VertexData.ComputeNormals(p,idx,norm);const v=new VertexData();v.positions=p;v.uvs=u;v.indices=idx;v.normals=norm;v.colors=colors;
  const m=new Mesh('Alder terrain',scene);v.applyToMesh(m);m.material=grass;m.metadata={surface:'grass'};m.receiveShadows=true;m.freezeWorldMatrix();trackMeshes.push(m);
 }
 function setCourse(course){
  if(activeCourse?.id===course.id)return;
  trackMeshes.forEach(m=>m.dispose());trackMeshes=[];environment?.dispose();activeCourse=course;
  canvas.dataset.kerbTriangles='0';environment=createEnvironment(scene,course);environment.setShadows(shadows,quality==='quality');environment.setQuality(quality);canvas.dataset.sceneryCount=String(environment.count);landscape(course);
  const half=course.width/2;
  ribbon(course,-half-5,half+5,-.065,gravel,'gravel shoulder',{surface:'gravel',uv:2.5});
  ribbon(course,-half,half,0,asphalt,'surface',{surface:'asphalt',uv:2.3});
  for(const side of [-1,1]){
   if(course.id==='alder'){
    // Painted paved runoffs outside the curves; matching lower-grip surface query.
    const outer=p=>side*(half+Math.max(.015,runoffWidth(course,p.bank,side)));
    ribbon(course,side>0?half:outer,side>0?outer:-half,-.025,runoff,'paved runoff',{uv:2.3});
    ribbon(course,side>0?half+5:-half-25,side>0?half+25:-half-5,-.11,grass,'graded verge',{surface:'grass',uv:2});
   }
   ribbon(course,side*half-.10,side*half+.10,.025,white,'boundary paint');
  }
  if(course.id==='straight'){
   for(let z=0;z<=1000;z+=100){marker(0,z,course.width-.5,.18,white);for(const side of [-1,1])marker(side*(half+1),z,.55,1.4,red,.10)}
   for(let z=25;z<1050;z+=25)marker(0,z,.10,4,white);
  }else{
   const route=makeRoute(course);
   if(course.id==='alder'){
    // Pit lane has its own paved strip behind the safety wall, not a selectable race route.
    ribbon(course,-half-16.5,-half-8.1,-.035,asphalt,'pit lane',{surface:'asphalt',uv:2.3,from:18,to:157});
    for(const q of [-half-16.3,-half-8.3])ribbon(course,q-.08,q+.08,.006,white,'pit edge',{from:18,to:157});
    const line=p=>clamp(p.bank*28,-1.8,1.8);
    ribbon(course,p=>line(p)-1.18,p=>line(p)+1.18,.015,rubber,'surface wear',{normalized:true});
    for(let at=38;at<route.total-30;at+=24){
      const k=Math.abs(wrapAngle(routePoint(route,at+28).heading-routePoint(route,at+10).heading));
      if(k<.085)continue;
      // Individual braking zones get tapered deposits instead of two continuous black rails.
      ribbon(course,p=>line(p)-.31,p=>line(p)+.31,.017,rubber,'braking rubber',{normalized:true,from:at-11,to:at+12});
    }
    const deposits=trackMeshes.filter(m=>m.material===rubber);
    if(deposits.length>1){const merged=Mesh.MergeMeshes(deposits,true,true,undefined,false,true);if(merged){trackMeshes=trackMeshes.filter(m=>!deposits.includes(m));trackMeshes.push(merged);}}
   }
   const marks=[];
   if(course.id==='alder')for(let at=22;at<154;at+=9){const p=routePoint(route,at,-half-12.3);marks.push(marker(p.x,p.z,.10,3.8,white,.005,p.heading));}
   // Checkered timing line and eight correctly oriented starting boxes.
   for(let row=0;row<2;row++)for(let i=0;i<16;i++){
    const p=routePoint(route,row*.55,-half+(i+.5)*course.width/16);
    marks.push(marker(p.x,p.z,course.width/16,.55,(i+row)%2===0?white:dark,.025,p.heading));
   }
   for(let i=0;i<8;i++){
    const s=30+Math.floor((7-i)/2)*8,l=(i%2===0?-1:1)*2.6;
    const a=routePoint(route,s,l),b=routePoint(route,s-.7,l-.48),c=routePoint(route,s-.7,l+.48);
    marks.push(marker(a.x,a.z,1.1,.14,white,.032,a.heading),marker(b.x,b.z,.12,1.5,white,.032,b.heading),marker(c.x,c.z,.12,1.5,white,.032,c.heading));
   }
   const kerbs=kerbGeometry(course);
   let kerbTriangles=0;
   for(const [paint,g] of Object.entries(kerbs)){
    if(!g.indices.length)continue;
    const normals=[];VertexData.ComputeNormals(g.positions,g.indices,normals);
    // Match up-facing road normals regardless of the handedness of the strip.
    if(normals.filter((_,i)=>i%3===1).reduce((a,b)=>a+b,0)<0){
     for(let i=0;i<g.indices.length;i+=3){[g.indices[i+1],g.indices[i+2]]=[g.indices[i+2],g.indices[i+1]];}
     VertexData.ComputeNormals(g.positions,g.indices,normals);
    }
    const v=new VertexData();v.positions=g.positions;v.indices=g.indices;v.normals=normals;v.uvs=g.uvs;
    const mesh=new Mesh('bevelled '+paint+' kerbs',scene);v.applyToMesh(mesh);mesh.material=paint==='red'?red:white;mesh.material.backFaceCulling=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();trackMeshes.push(mesh);kerbTriangles+=g.indices.length/3;
   }
   canvas.dataset.kerbTriangles=String(kerbTriangles);
   for(const material of [red,white,dark]){const group=marks.filter(m=>m.material===material);if(group.length){const merged=Mesh.MergeMeshes(group,true,true,undefined,false,true);trackMeshes=trackMeshes.filter(m=>!group.includes(m));if(merged)trackMeshes.push(merged)}}
  }
  applySurfaceMaterials();
 }
 let cameraMode=0;const poseState=createPoseState(),cameraTarget=new Vector3(0,1,5),lastRoot=new Vector3(0,0,0);let hasCamera=false;
 function update(s,dt,instant=false){
 updatePose(poseState,s,dt,instant);
 const fallen=s.crashed?remountFrame(s.remount??0,s.crashSide):null;
 const remount=fallen?(s.remount>0?approachRiderFrame(s,fallen):detachedRiderFrame(s,fallen)):null;
 const visualLean=remount?s.lean*(1-remount.lift):s.lean;
 const road=activeCourse?roadAt(activeCourse,s.x,s.z,s.heading):{height:0,grade:0};const contact=chassisContact(visualLean,road.bank??0,s.frontTravel,s.rearTravel);
 const heave=.008+(s.crashed?Math.max(.20*(1-remount.lift),contact.heave):contact.heave);
 root.position.set(s.x,road.height+heave,s.z);root.rotation.y=s.heading;root.rotation.x=-road.grade;roll.rotation.z=-visualLean;roll.rotation.x=contact.pitch;roll.rotation.y=remount?(s.crashYaw??0)*(1-remount.lift):0;
 for(const {mesh,d} of contactShadows){
   const x=s.x+Math.sin(s.heading)*d,z=s.z+Math.cos(s.heading)*d,r=activeCourse?roadAt(activeCourse,x,z,s.heading):road;
   mesh.position.set(x,r.height+.011,z);mesh.rotation.set(-r.grade,s.heading,-(r.bank??0));mesh.setEnabled(!s.crashed||remount?.lift>.85);
 }
 riderShadow.setEnabled(!!remount&&(remount.groundWeight>.15||s.slideTime>.55));if(remount){const x=s.x+Math.cos(s.heading)*remount.hip[0]+Math.sin(s.heading)*remount.hip[2],z=s.z-Math.sin(s.heading)*remount.hip[0]+Math.cos(s.heading)*remount.hip[2],r=activeCourse?roadAt(activeCourse,x,z,s.heading):road;riderShadow.position.set(x,r.height+.013-(r.surface==='grass'?.11:r.surface==='gravel'?.065:0),z);riderShadow.rotation.set(-r.grade,s.heading,-(r.bank??0));}
 canvas.dataset.riderLook=poseState.look.toFixed(3);canvas.dataset.riderLean=poseState.lean.toFixed(3);canvas.dataset.riderStance=poseState.stance.toFixed(3);
 canvas.dataset.crashKind=s.crashed?s.crashKind:'none';canvas.dataset.remount=remount?(s.remount>0?remount.phase:'Fallen'):'riding';
 if(remount){
  const x=s.x+Math.cos(s.heading)*remount.hip[0]+Math.sin(s.heading)*remount.hip[2],z=s.z-Math.sin(s.heading)*remount.hip[0]+Math.cos(s.heading)*remount.hip[2];
  const ground=activeCourse?roadAt(activeCourse,x,z):road;
  const surfaceHeight=ground.height-(ground.surface==='grass'?.11:ground.surface==='gravel'?.065:0);
  const adjusted={...remount,hip:[remount.hip[0],remount.hip[1]+surfaceHeight-road.height,remount.hip[2]]};
  playerModel?.recovery(adjusted,root,heave,surfaceHeight);
  canvas.dataset.riderSeparation=Math.hypot(remount.hip[0],remount.hip[2]).toFixed(2);
 }
 else {canvas.dataset.riderSeparation='0';playerModel?.ridingFrame();playerModel?.pose(poseState.lean,poseState.stance,poseState.look);}
 playerModel?.suspension(contact.offset);
 if(playerModel&&!remount){const error=playerModel.lockContacts(s.steeringAngle,poseState.footLeft,road.height,poseState.footRight);canvas.dataset.footDown=poseState.footDown.toFixed(2);canvas.dataset.footLeft=poseState.footLeft.toFixed(2);canvas.dataset.footRight=poseState.footRight.toFixed(2);canvas.dataset.contactError=error.toFixed(4);}
 canvas.dataset.frontTravel=s.frontTravel.toFixed(4);canvas.dataset.rearTravel=s.rearTravel.toFixed(4);canvas.dataset.chassisPitch=contact.pitch.toFixed(4);
 playerModel?.spin(s.wheelAngle,s.steeringAngle);wheels[0].rotation.x=s.wheelAngle;wheels[1].rotation.x=s.wheelAngle;rider.position.x=Math.sin(s.lean)*.08;
 const forward=new Vector3(Math.sin(s.heading),Math.tan(road.grade),Math.cos(s.heading));
 dust.emitter.set(s.x-forward.x*.72,road.height+.07-(road.surface==='grass'?.11:road.surface==='gravel'?.065:0),s.z-forward.z*.72);
 dust.direction1.set(-forward.x*1.5-.45,.2,-forward.z*1.5-.45);
 dust.direction2.set(-forward.x*.7+.45,.8,-forward.z*.7+.45);
 dust.emitRate=dustRate(s,quality);canvas.dataset.dustRate=String(dust.emitRate);
 let target=root.position.add(forward.scale(cameraMode===1?18:5.5)).add(new Vector3(0,.56,0));
 let pos=root.position.add(forward.scale(-3.85-s.speed*.003)).add(new Vector3(0,1.65,0));
 const onboard=cameraMode===1&&!remount;
 playerModel?.setHelmetVisible(!onboard);
 if((onboard||!canvas.dataset.dashboardSpeed)&&playerModel?.updateDashboard(s,performance.now(),instant))canvas.dataset.dashboardSpeed=String(Math.round(s.speed*3.6));
 if(onboard){
  root.computeWorldMatrix(true);roll.computeWorldMatrix(true);
  // An eye point behind the nose allows the actual fairing/instruments to
  // stay in view. Hide only the player's helmet/face to avoid near-plane clipping.
  const head=playerModel?.headLocation(),anchor=Vector3.TransformCoordinates(new Vector3(0,1.43,.22),roll.getWorldMatrix());
  pos=head?Vector3.Lerp(anchor,head,.05):anchor;
  const gaze=s.heading+poseState.look*.45;
  target=pos.add(new Vector3(Math.sin(gaze)*18,-8.6+Math.tan(road.grade)*18,Math.cos(gaze)*18));
 }
 if(remount){
  const side=s.crashSide||1,right=new Vector3(Math.cos(s.heading),0,-Math.sin(s.heading));
  const offset=right.scale(remount.hip[0]).add(forward.scale(remount.hip[2])),extent=Math.hypot(remount.hip[0],remount.hip[2]);
  const center=root.position.add(offset.scale(.48));
  pos=center.add(forward.scale(-3.9-Math.min(16,extent*.60))).add(right.scale(side*(2.5+Math.min(9,extent*.35)))).add(new Vector3(0,2.1+Math.min(8,extent*.28),0));
  target=center.add(new Vector3(0,.65,0));
 }
 const delta=root.position.subtract(lastRoot);
 if(hasCamera&&!instant){camera.position.addInPlace(delta);cameraTarget.addInPlace(delta);}
 lastRoot.copyFrom(root.position);hasCamera=true;
 const a=instant?1:1-Math.exp(-12*dt);
 camera.position=Vector3.Lerp(camera.position,pos,a);
 cameraTarget.copyFrom(Vector3.Lerp(cameraTarget,target,a));
 const headLean=cameraMode===1&&!remount?clamp(s.lean*.65,-.68,.68):0;
 camera.upVector.set(Math.cos(s.heading)*Math.sin(headLean),Math.cos(headLean),-Math.sin(s.heading)*Math.sin(headLean));
 canvas.dataset.foliage=environment?.foliageReady()?"ready":"fallback";canvas.dataset.skyPhoto=sky.metadata.photoReady?'ready':'fallback';camera.setTarget(cameraTarget);const fov=(cameraMode===1?1.38:.81)+clamp(s.speed/95,0,1)*.12;camera.fov=instant?fov:damp(camera.fov,fov,4,dt);canvas.dataset.cameraMode=cameraMode===1?'onboard':'chase';canvas.dataset.detachedRiderSpeed=riderSlideSpeed(s).toFixed(2);canvas.dataset.cameraDistance=Vector3.Distance(camera.position,root.position).toFixed(2);
 canvas.dataset.roadHeight=road.height.toFixed(2);canvas.dataset.roadGrade=road.grade.toFixed(3);for(const m of [sun])m.position=root.position.add(new Vector3(20,35,15));
 updateOpponents(s,dt);
 const now=performance.now();if(quality==='balanced'&&now-lastScaleCheck>2200){lastScaleCheck=now;const next=nextResolutionScale(scaling,engine.getFps());if(next!==scaling){scaling=next;engine.setHardwareScalingLevel(next);canvas.dataset.resolutionScale=next.toFixed(2);}}
 scene.render();
 }
 window.addEventListener('resize',()=>engine.resize());
 return {engine,scene,setCourse,setOpponents,setQuality,update,toggleCamera(){cameraMode=1-cameraMode;return cameraMode?'ONBOARD':'CHASE'}};
}
