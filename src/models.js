import { LoadAssetContainerAsync, Color3, Quaternion, Vector3, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

// Static gzip files avoid server-specific Content-Encoding configuration.
async function loadModel(scene, name){
  const response=await fetch(import.meta.env.BASE_URL+'assets/models/'+name+'.glb.gz');
  if(!response.ok)throw new Error(name+' asset: HTTP '+response.status);
  const decoded=response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(decoded).arrayBuffer());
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
  for(const group of r.animationGroups){
    // Single authored racing pose retained as a skinned, one-frame animation.
    group.start(false,1,group.from,group.to);
    group.goToFrame(group.from);
    group.pause();
  }
  for(const n of nodes){
    if(n.getTotalVertices?.()>0){n.receiveShadows=true;if(shadow)shadow.addShadowCaster(n);}
  }
  const originals=wheels.map(w=>w.rotationQuaternion?.clone()??Quaternion.FromEulerVector(w.rotation));
  // Wheel meshes rotate around their actual axle centers, independently of lean.
  return {
    spin(angle){wheels.forEach((w,i)=>{w.rotationQuaternion=originals[i].multiply(Quaternion.RotationAxis(Vector3.Right(),angle));});},
    dispose(){
      if(shadow)for(const n of nodes)if(n.getTotalVertices?.()>0)shadow.removeShadowCaster(n);
      [...m.animationGroups,...r.animationGroups].forEach(g=>g.dispose());
      facing.dispose(false,false);
      for(const mat of bikeMaterials)mat.dispose(false,false);
      [...m.skeletons,...r.skeletons].forEach(s=>s.dispose());
    }
  };
}
