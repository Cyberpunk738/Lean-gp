import { LoadAssetContainerAsync, Color3, Quaternion, Vector3, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {solveLimb} from './rider-ik.js';
import {poseWeights} from './rider-pose.js';
import {wheelSpinAngles} from './suspension.js';
import {createBikeDetails} from './bike-detail.js';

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

export function mountRaceModels(assets, parent, id, color, shadow, detailed=false){
  const prefix=id+':';
  const ai=id!=='player'&&!detailed;
  const m=(ai?assets.opponent:assets.bike).instantiateModelsToScene(n=>prefix+n,true,{doNotInstantiate:true});
  const r=ai?{rootNodes:[],animationGroups:[],skeletons:[]}:assets.rider.instantiateModelsToScene(n=>prefix+n,false,{doNotInstantiate:true});
  const roots=[...m.rootNodes,...r.rootNodes];
  const facing=new TransformNode(prefix+'forward',parent.getScene());facing.parent=parent;facing.rotation.y=Math.PI;m.rootNodes.forEach(n=>n.parent=facing);
  const riderFrame=new TransformNode(prefix+'independent rider',parent.getScene());riderFrame.parent=parent;riderFrame.rotation.y=Math.PI;
  r.rootNodes.forEach(n=>n.parent=riderFrame);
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
      const samples=Array.from({length:13},(_,i)=>animation.evaluate(group.from+(group.to-group.from)*i/12).clone());
      const neutral=samples[0];
      target[property].copyFrom(neutral);
      const quaternion=neutral instanceof Quaternion;
      if(samples.some(v=>!v.equalsWithEpsilon(neutral,1e-5))||/mixamorig:(Left|Right)(Arm|ForeArm|UpLeg|Leg)_/.test(target.name)&&quaternion)tracks.push({target,property,samples,quaternion});
    }
  }
  const head=nodes.find(n=>n.name.startsWith(prefix+'mixamorig:Head_'));
  const headNeutral=head?.rotationQuaternion?.clone();
  const helmetMeshes=nodes.filter(n=>n.material&&/Helmet|Hidden face/i.test(n.material.name));
  const animatedHead=tracks.some(t=>t.target===head&&t.property==='rotationQuaternion');
  function pose(lean,stance,look=0){
    applyPose(poseWeights(lean,stance>0?stance*.28:stance));
    if(head&&headNeutral){
      if(!animatedHead)head.rotationQuaternion.copyFrom(headNeutral);
      if(Math.abs(look)>1e-5)head.rotate(Vector3.Up(),look,1);
    }
  }
  function applyPose(weights){
    weights=weights.filter(([,w])=>w>1e-7);
    if(!weights.length)return;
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
  // Keep blended joint lengths but correct wrist/ankle contact in the moving
  // chassis frame. Neutral authored targets are calibrated from the same rig.
  const pos=n=>{n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
  const hips=nodes.find(n=>n.name.startsWith(prefix+'mixamorig:Hips_'));
  const hipLocal=hips?Vector3.TransformCoordinates(pos(hips),riderFrame.computeWorldMatrix(true).clone().invert()):null;
  function ridingFrame(){
    if(riderFrame.parent!==facing.parent)riderFrame.parent=facing.parent;
    riderFrame.position.setAll(0);riderFrame.rotationQuaternion=Quaternion.RotationYawPitchRoll(Math.PI,0,0);
  }
  function recovery(frame,root,heave,groundHeight){
    if(!hipLocal)return;
    riderFrame.parent=root;
    const q=Quaternion.RotationAxis(Vector3.Forward(),-frame.roll).multiply(Quaternion.RotationYawPitchRoll(Math.PI,0,0));
    riderFrame.rotationQuaternion=q;
    const hip=new Vector3(frame.hip[0],frame.hip[1]-heave,frame.hip[2]);
    riderFrame.position.copyFrom(hip.subtract(hipLocal.applyRotationQuaternion(q)));
    applyPose(frame.weights);
    // A small vertical correction anchors the lowest boot during the lift.
    // Fade it out as the rider's weight transfers onto the saddle.
    const ankles=nodes.filter(n=>/mixamorig:(Left|Right)Foot_/.test(n.name));
    if(frame.groundWeight>0&&ankles.length){
      const low=Math.min(...ankles.map(n=>pos(n).y));
      riderFrame.position.y+=Math.max(-.18,Math.min(.18,groundHeight+.095-low))*frame.groundWeight;
    }
    // Guide the nearer hand toward the actual moving handlebar during lift.
    // Reach-limited IK prevents overstretching the arm.
    if(frame.gripWeight>0){
      const world=facing.computeWorldMatrix(true);
      const hands=joints.filter(j=>j.hand).map(j=>({j,goal:Vector3.TransformCoordinates(j.target,world)}));
      hands.sort((a,b)=>Vector3.Distance(pos(a.j.chain[2]),a.goal)-Vector3.Distance(pos(b.j.chain[2]),b.goal));
      const h=hands[0];if(h){
       const [a,b,c]=h.j.chain,goal=Vector3.Lerp(pos(c),h.goal,frame.gripWeight);
       const solved=solveLimb(pos(a).asArray(),pos(b).asArray(),pos(c).asArray(),goal.asArray());
       aim(a,b,Vector3.FromArray(solved.joint));aim(b,c,Vector3.FromArray(solved.end));
      }
    }
  }
  const joints=[];
  if(!ai){
    const lookup=k=>nodes.find(n=>n.name.startsWith(prefix+'mixamorig:'+k+'_'));
    const inv=facing.computeWorldMatrix(true).clone().invert();
    for(const side of ['Left','Right'])for(const [keys,hand] of [[['Arm','ForeArm','Hand'],true],[['UpLeg','Leg','Foot'],false]]){
      const chain=keys.map(k=>lookup(side+k));if(chain.some(n=>!n))continue;
      joints.push({chain,hand,side,target:Vector3.TransformCoordinates(pos(chain[2]),inv)});
    }
  }
  const aim=(joint,child,target)=>{
    const a=pos(joint),u=pos(child).subtract(a).normalize(),v=target.subtract(a).normalize();
    const axis=Vector3.Cross(u,v),dot=Math.max(-1,Math.min(1,Vector3.Dot(u,v)));
    if(axis.lengthSquared()>1e-12)joint.rotate(axis.normalize(),Math.acos(dot),1);
    joint.computeWorldMatrix(true);child.computeWorldMatrix(true);
  };
  const gripCentre=joints.filter(j=>j.hand).reduce((p,j)=>p.addInPlace(j.target),Vector3.Zero()).scale(.5);
  function lockContacts(steer,footDown=0,groundHeight=0,rightFootDown=0){
    if(!joints.length)return 0;
    // Transform endpoints from model space; wrists follow the steering yaw.
    const world=facing.computeWorldMatrix(true),turn=Quaternion.RotationAxis(Vector3.Up(),-steer);
    let error=0;
    for(const {chain:[a,b,c],target,hand,side} of joints){
      const local=hand?target.subtract(gripCentre).applyRotationQuaternion(turn).add(gripCentre):target;
      let goal=Vector3.TransformCoordinates(local,world);
      const support=side==='Left'?footDown:rightFootDown;
      const planted=!hand&&support>.001;
      if(planted){
        const out=Vector3.TransformCoordinates(local.add(new Vector3(Math.sign(local.x||1)*.16,0,-.02)),world);
        out.y=groundHeight+.105;
        goal=Vector3.Lerp(goal,out,support);
      }
      const solved=solveLimb(pos(a).asArray(),pos(b).asArray(),pos(c).asArray(),goal.asArray());
      aim(a,b,Vector3.FromArray(solved.joint));aim(b,c,Vector3.FromArray(solved.end));
      error=Math.max(error,Vector3.Distance(pos(c),planted?Vector3.FromArray(solved.end):goal));
    }
    return error;
  }
  // More credible reflectance for the original fictional paint, visor and leather.
  for(const mat of [...bikeMaterials,...r.rootNodes.flatMap(n=>[n,...n.getDescendants()]).map(n=>n.material).filter(Boolean)]){
    if(!mat.clearCoat)continue;
    if(/Engine alloy|Brake steel|Chain steel/.test(mat.name)){mat.metallic=.83;mat.roughness=.32;}
    if(/Slick rubber/.test(mat.name)){mat.metallic=0;mat.roughness=.92;}
    if(/Forged wheels/.test(mat.name)){mat.metallic=.63;mat.roughness=.39;}
    if(/Team paint|Fairing pearl|Helmet pearl/.test(mat.name)){mat.clearCoat.isEnabled=true;mat.clearCoat.intensity=.76;mat.clearCoat.roughness=.17;}
    else if(/visor|Smoked screen/.test(mat.name)){mat.clearCoat.isEnabled=true;mat.clearCoat.intensity=.9;mat.clearCoat.roughness=.12;}
    else if(/Rider leather|Rider accent/.test(mat.name)&&mat.sheen){mat.sheen.isEnabled=true;mat.sheen.intensity=.15;mat.sheen.color=Color3.FromHexString('#646871');mat.sheen.roughness=.65;}
  }
  for(const n of nodes){
    if(n.getTotalVertices?.()>0){n.receiveShadows=true;if(shadow)shadow.addShadowCaster(n);}
  }
  const details=id==='player'?createBikeDetails(parent.getScene(),nodes,paint,color):null;
  const originals=wheels.map(w=>w.rotationQuaternion?.clone()??Quaternion.FromEulerVector(w.rotation));
  const wheelOrigins=wheels.map(w=>w.position.clone());
  // Wheel meshes rotate around their actual axle centers, independently of lean.
  return {
    spin(angle,steer=0){const angles=wheelSpinAngles(angle);wheels.forEach((w,i)=>{const steerQ=Quaternion.RotationAxis(Vector3.Up(),i===1?-steer:0);w.rotationQuaternion=originals[i].multiply(steerQ).multiply(Quaternion.RotationAxis(Vector3.Right(),angles[i]));});},
    suspension(offset){wheels.forEach((w,i)=>{const o=i===0?offset.rear:offset.front;w.position.copyFrom(wheelOrigins[i]);w.position.y+=o.y;w.position.z-=o.z;});},
    setEnabled(enabled){facing.setEnabled(enabled);riderFrame.setEnabled(enabled);},reparent(parent){facing.parent=parent;riderFrame.parent=parent;},setColor(color){if(paint)paint.albedoColor=Color3.FromHexString(color).toLinearSpace();},
    headLocation(){return head?pos(head):null;},
    setHelmetVisible(visible){for(const n of helmetMeshes)n.isVisible=visible;},
    detailReady:details?.dash??false,liveryReady:details?.livery??false,updateDashboard(bike,now,force){return details?.update(bike,now,force)??false;},
    pose, recovery, ridingFrame, lockContacts, poseTracks:tracks.length, contactChains:joints.length,
    dispose(){
      details?.dispose();
      if(shadow)for(const n of nodes)if(n.getTotalVertices?.()>0)shadow.removeShadowCaster(n);
      [...m.animationGroups,...r.animationGroups].forEach(g=>g.dispose());
      facing.dispose(false,false);riderFrame.dispose(false,false);
      for(const mat of bikeMaterials)mat.dispose(false,false);
      [...m.skeletons,...r.skeletons].forEach(s=>s.dispose());
    }
  };
}
