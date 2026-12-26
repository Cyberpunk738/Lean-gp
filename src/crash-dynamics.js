// Reduced, deterministic crash model. The rear slide is a demand-based estimate;
// the airborne rider is an authored trajectory, not a rigid-body ragdoll.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const damp=(v,t,k,dt)=>t+(v-t)*Math.exp(-k*dt);
export function updateRearSlide(b,rear,front,dt){
 const previous=b.rearSlide,returnRate=((b.priorRearDemand??rear.demand)-rear.demand)/Math.max(.001,dt);b.priorRearDemand=rear.demand;
 const loaded=Math.abs(b.lean)>.38&&b.speed>14;
 const active=b.throttle>.28||b.rearBrake>.22||b.brake>.40;
 const excess=loaded&&active?clamp((rear.demand-1.12)*1.65,0,1):0;
 b.rearSlide=damp(previous,excess,excess>previous?4.8:3.8,dt);
 // Only a substantial rear slide followed by a sudden return to grip can
 // cause a high-side. Restoring grip on an upright or slow bike is safe.
 return previous>.72&&loaded&&returnRate>8&&rear.demand<1.03&&front.demand<1.12;
}
export function beginCrash(b,kind='low-side',side=Math.sign(b.lean)||1){
 if(b.crashed)return false;
 b.crashed=true;b.crashKind=kind;b.crashSide=side>=0?1:-1;b.crashSpeed=b.speed;
 b.slideTime=0;b.remount=0;b.riderSlide=startRiderSlide(b);b.recoveryRise=0;b.recoveryRequestTime=null;b.crashYaw=0;b.crashYawRate=b.crashSide*(kind==='high-side'?1.7:kind==='impact'?1.1:.7);
 return true;
}
export function updateCrashYaw(b,dt){
 const s=b.crashSpeed>0?clamp(b.speed/b.crashSpeed,0,1):0;
 b.crashYawRate=damp(b.crashYawRate,b.crashSide*.20*s,2.5,dt);
 b.crashYaw=clamp(b.crashYaw+b.crashYawRate*s*dt,-.85,.85);
}
export function fallFrame(b,fallen){
 // Transfer the rider from the saddle to a ground pose over the first fraction
 // of the slide. A rear-grip snap gives a larger short airborne arc.
 const high=b.crashKind==='high-side',duration=high?1.12:.55,t=clamp(b.slideTime/duration,0,1),u=smooth(t);
 const arc=Math.sin(Math.PI*t)*(high?.92:.14)*clamp((b.crashSpeed||15)/22,.5,1.3);
 const side=b.crashSide||1,initialX=Math.sin(b.lean)*.93,initialY=Math.cos(b.lean)*.93;
 return {...fallen,
  weights:[[0,1-u],[9,u]],
  hip:[initialX*(1-u)+fallen.hip[0]*u+side*Math.sin(Math.PI*t)*(high?.40:.11),initialY*(1-u)+fallen.hip[1]*u+arc,fallen.hip[2]+Math.sin(Math.PI*t)*(high?.45:.1)],
  roll:b.lean*(1-u)+fallen.roll*u+side*Math.sin(Math.PI*t)*(high?.64:.12),
  groundWeight:0,gripWeight:0};
}

// Independent ground-plane state for the ejected rider. This uses a reduced
// friction model (not a skeletal ragdoll); the visual fall stays authored.
export function startRiderSlide(b){
 const side=b.crashSide||1,high=b.crashKind==='high-side',impact=b.crashKind==='impact';
 const forward=b.heading,rightX=Math.cos(forward),rightZ=-Math.sin(forward);
 const v=b.crashSpeed*(impact?.48:high?.92:.98),kick=side*(high?3.5:impact?2.0:1.7);
 const x=Math.sin(b.lean)*.93;
 return {x:b.x+rightX*x-Math.sin(forward)*.29,z:b.z+rightZ*x-Math.cos(forward)*.29,
  vx:Math.sin(forward)*v+rightX*kick,vz:Math.cos(forward)*v+rightZ*kick};
}
export const riderSlideSpeed=b=>b.riderSlide?Math.hypot(b.riderSlide.vx,b.riderSlide.vz):0;
export function advanceRiderSlide(r,dt,surface,airborne=false){
 const v=Math.hypot(r.vx,r.vz);
 if(v<1e-5){r.vx=r.vz=0;return;}
 const mu=({asphalt:.79,runoff:.75,grass:.62,gravel:.72})[surface]??.62;
 const next=Math.max(0,v-(airborne?.4:9.81*mu+.003*v*v)*dt);
 const travel=(v+next)*.5*dt/v;
 r.x+=r.vx*travel;r.z+=r.vz*travel;
 r.vx*=next/v;r.vz*=next/v;
}
export function riderOffset(b){
 if(!b.riderSlide)return null;
 const x=b.riderSlide.x-b.x,z=b.riderSlide.z-b.z,c=Math.cos(b.heading),s=Math.sin(b.heading);
 return [x*c-z*s,x*s+z*c];
}
export function recoveryRiseDuration(b){
 const p=riderOffset(b);
 return p?clamp(.38+Math.max(0,Math.hypot(p[0]-(b.crashSide||1),p[1]+.34)-.5)/12,.38,.9):.38;
}
export function detachedRiderFrame(b,fallen){
 const frame=fallFrame(b,fallen),p=riderOffset(b);
 return p?{...frame,hip:[p[0],frame.hip[1],p[1]]}:frame;
}
// Blend the independently stopped rider into the authored lift posture
// over a distance-dependent first recovery phase, then use the normal poses.
export function approachRiderFrame(b,frame){
 const p=riderOffset(b);if(!p||b.remount>=.65)return frame;
 const u=smooth(b.remount/.65);
 return {...frame,hip:[p[0]*(1-u)+frame.hip[0]*u,frame.hip[1],p[1]*(1-u)+frame.hip[2]*u]};
}
