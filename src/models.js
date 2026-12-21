import { LoadAssetContainerAsync, Color3, Quaternion, Vector3, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {poseWeights} from './rider-pose.js';

// Static gzip files avoid server-specific Content-Encoding configuration.
async function loadModel(scene, name){
  const response=await fetch(import.meta.env.BASE_URL+'assets/models/'+name+'.glb.gz');
  if(!response.ok)throw new Error(name+' asset: HTTP '+response.status);
  const raw=new Uint8Array(await response.arrayBuffer());
  const bytes=raw[0]===0x1f&&raw[1]===0x8b?new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):raw;
  return LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb',name:name+'.glb'});
}

export async function loadRaceModels(scene){
  const [bike,rider,opponent]=await Promise.all([loadModel(scene,'prototype'),loadModel(scene,'rider'),loadModel(scene,'opponent')]);
  return {bike,rider,opponent};
}

export function mountRaceModels(assets, parent, id, color, shadow){
  const prefix=id+':';
  const ai=id!=='player';
  const m=(ai?assets.opponent:assets.bike).instantiateModelsToScene(n=>prefix+n,true,{doNotInstantiate:true});
  const r=ai?{rootNodes:[],animationGroups:[],skeletons:[]}:assets.rider.instantiateModelsToScene(n=>prefix+n,false,{doNotInstantiate:true});
  const roots=[...m.rootNodes,...r.rootNodes];
  const facing=new TransformNode(prefix+'forward',parent.getScene());facing.parent=parent;facing.rotation.y=Math.PI;roots.forEach(n=>n.parent=facing);
  const nodes=roots.flatMap(n=>[n,...n.getDescendants()]);
  const wheels=['wheel_rear','wheel_front'].map(k=>nodes.find(n=>n.name===prefix+k));
  if(wheels.some(n=>!n))throw new Error('Incomplete wheel hierarchy');
  const bikeMaterials=new Set(m.rootNodes.flatMap(n=>[n,...n.getDescendants()]).flatMap(n=>n.material?[n.material]:[]));
  const paint=[...bikeMaterials].find(mat=>mat.name.includes('Team paint'));
  if(paint)paint.albedoColor=Color3.FromHexString(color).toLinearSpace();
  // Sample the authored pose lattice; animations never play on an elapsed-time loop.
  const tracks=[];
  for(const group of r.animationGroups){
    for(const {animation,target} of group.targetedAnimations){
      const property=animation.targetProperty;
      const samples=Array.from({length:9},(_,i)=>animation.evaluate(group.from+(group.to-group.from)*i/8).clone());
      const neutral=samples[0];
      target[property].copyFrom(neutral);
      const quaternion=neutral instanceof Quaternion;
      if(samples.some(v=>!v.equalsWithEpsilon(neutral,1e-5)))tracks.push({target,property,samples,quaternion});
    }
  }
  function pose(lean,stance){
    const weights=poseWeights(lean,stance);
    for(const {target,property,samples,quaternion} of tracks){
      let x=0,y=0,z=0,w=0;
      const ref=samples[weights[0][0]];
      for(const [i,weight] of weights){
        const q=samples[i],sign=quaternion&&Quaternion.Dot(ref,q)<0?-1:1,k=weight*sign;
        x+=q.x*k;y+=q.y*k;z+=q.z*k;if(quaternion)w+=q.w*k;
      }
      if(quaternion){target[property].copyFromFloats(x,y,z,w);target[property].normalize();}
      else target[property].copyFromFloats(x,y,z);
    }
  }
  pose(0,0);
  for(const n of nodes){
    if(n.getTotalVertices?.()>0){n.receiveShadows=true;if(shadow)shadow.addShadowCaster(n);}
  }
  const originals=wheels.map(w=>w.rotationQuaternion?.clone()??Quaternion.FromEulerVector(w.rotation));
  // Wheel meshes rotate around their actual axle centers, independently of lean.
  return {
    spin(angle,steer=0){wheels.forEach((w,i)=>{const steerQ=Quaternion.RotationAxis(Vector3.Up(),i===1?-steer:0);w.rotationQuaternion=originals[i].multiply(steerQ).multiply(Quaternion.RotationAxis(Vector3.Right(),angle));});},
    pose, poseTracks:tracks.length,
    dispose(){
      if(shadow)for(const n of nodes)if(n.getTotalVertices?.()>0)shadow.removeShadowCaster(n);
      [...m.animationGroups,...r.animationGroups].forEach(g=>g.dispose());
      facing.dispose(false,false);
      for(const mat of bikeMaterials)mat.dispose(false,false);
      [...m.skeletons,...r.skeletons].forEach(s=>s.dispose());
    }
  };
}
