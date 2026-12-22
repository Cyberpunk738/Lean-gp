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
 b.slideTime=0;b.remount=0;b.crashYaw=0;b.crashYawRate=b.crashSide*(kind==='high-side'?1.7:kind==='impact'?1.1:.7);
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
