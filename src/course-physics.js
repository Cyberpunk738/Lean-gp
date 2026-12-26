import {nearest,roadAt} from './course.js';
import {beginCrash,advanceRiderSlide,riderSlideSpeed} from './crash-dynamics.js';
import {createBike,stepBike} from './physics.js';
// Continuous corridor approximation for Alder's guardrails. Contact dissipates
// speed and redirects the slide along the barrier; not rigid-body collision.
export function resolveTrackBoundary(course,before,bike,after){
 if(course.id!=='alder')return false;
 const limit=course.width/2+7.05;
 const clearance=bike.crashed?2.05:1.45;
 if(after.distance<=limit-clearance)return false;
 const side=Math.sign(after.lateral)||1,seg=course.segments[after.index];
 const x=seg.a.x+seg.dx*after.t,z=seg.a.z+seg.dz*after.t;
 bike.x=x+seg.dz/seg.len*side*(limit-clearance);bike.z=z-seg.dx/seg.len*side*(limit-clearance);
 const tangent=seg.heading;const forward=Math.cos(bike.heading-tangent)>=0;
 bike.heading=Math.atan2(Math.sin(tangent+(forward?0:Math.PI)),Math.cos(tangent+(forward?0:Math.PI)));
 if(bike.speed>5&&!bike.crashed){beginCrash(bike,'impact',forward?-side:side);bike.lossRisk=1;bike.speed*=.3;}
 else if(!bike.crashed)bike.speed=0;
 if(bike.crashed){bike.crashSide=forward?-side:side;bike.crashYaw=0;bike.crashYawRate=0;}
 bike.latAccel=0;
 return true;
}
// The rider has a separate ground-plane trajectory, and cannot slide through
// Alder's guardrail. Dissipate normal velocity at the safety corridor.
export function constrainRider(course,r){
 if(course.id!=='alder')return false;
 const n=nearest(course,r.x,r.z),limit=course.width/2+6.15;
 if(n.distance<=limit)return false;
 const seg=course.segments[n.index],side=Math.sign(n.lateral)||1;
 const nx=seg.dz/seg.len*side,nz=-seg.dx/seg.len*side;
 r.x=seg.a.x+seg.dx*n.t+nx*limit;r.z=seg.a.z+seg.dz*n.t+nz*limit;
 const normal=r.vx*nx+r.vz*nz;
 if(normal>0){r.vx-=1.15*normal*nx;r.vz-=1.15*normal*nz;r.vx*=.65;r.vz*=.65;}
 return true;
}
export function stepOnCourse(bike,input,dt,course){
 const before=roadAt(course,bike.x,bike.z,bike.heading);
 stepBike(bike,input,dt,before);
 const after=roadAt(course,bike.x,bike.z,bike.heading);
 if(resolveTrackBoundary(course,before,bike,after)){
  const safe=roadAt(course,bike.x,bike.z,bike.heading);
  bike.roadHeight=safe.height;bike.grade=safe.grade;bike.bank=safe.bank;
 }else{bike.roadHeight=after.height;bike.grade=after.grade;bike.bank=after.bank;}
 if(bike.crashed&&bike.riderSlide&&bike.remount<=0){
  const r=bike.riderSlide,ground=roadAt(course,r.x,r.z);
  advanceRiderSlide(r,dt,ground.surface,bike.crashKind==='high-side'&&bike.slideTime<.85);
  constrainRider(course,r);
 }
 return bike;
}

// Reset physical pose on the closest piece of asphalt without advancing lap
// progress or refreshing consumables. Prefer a shoulder away from the racing line.
export function recoverBike(course,bike,traffic=[]){
 const n=nearest(course,bike.x,bike.z),seg=course.segments.find(s=>s.index===n.index);
 const side=Math.sign(n.lateral)||1,edge=Math.max(0,course.width/2-2);
 const x=seg.a.x+seg.dx*n.t,z=seg.a.z+seg.dz*n.t;
 const candidates=[side*edge,-side*edge,0].map(l=>({x:x+seg.dz/seg.len*l,z:z-seg.dx/seg.len*l,heading:seg.heading}));
 const p=candidates.find(p=>roadAt(course,p.x,p.z,p.heading).surface==='asphalt'&&traffic.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>5));
 if(!p)return false;
 const saved=Object.fromEntries(['fuel','frontTemp','rearTemp','frontWear','rearWear','distance','elapsed'].map(k=>[k,bike[k]]));
 const road=roadAt(course,p.x,p.z,p.heading);
 Object.assign(bike,createBike(p),saved,{roadHeight:road.height,grade:road.grade,bank:road.bank,surface:road.surface});
 return true;
}
export const RECOVERY_DELAY=.25;
export function recoveryClock(bike,elapsed,dt){
 return bike.crashed&&bike.speed<.5&&riderSlideSpeed(bike)<.5?Math.min(RECOVERY_DELAY,elapsed+dt):0;
}
