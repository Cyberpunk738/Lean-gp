import {roadAt} from './course.js';
import {stepBike} from './physics.js';
// Continuous corridor approximation for Alder's guardrails. Contact dissipates
// speed and redirects the slide along the barrier; not rigid-body collision.
export function resolveTrackBoundary(course,before,bike,after){
 if(course.id!=='alder')return false;
 const limit=course.width/2+7.05;
 if(after.distance<=limit||before.distance>limit+.1)return false;
 const side=Math.sign(after.lateral)||1,seg=course.segments[after.index];
 const x=seg.a.x+seg.dx*after.t,z=seg.a.z+seg.dz*after.t;
 bike.x=x+seg.dz/seg.len*side*(limit-.12);bike.z=z-seg.dx/seg.len*side*(limit-.12);
 const tangent=seg.heading;const forward=Math.cos(bike.heading-tangent)>=0;
 bike.heading=Math.atan2(Math.sin(tangent+(forward?0:Math.PI)),Math.cos(tangent+(forward?0:Math.PI)));
 if(bike.speed>5&&!bike.crashed){bike.crashed=true;bike.crashSide=Math.sign(bike.lean)||side;bike.slideTime=0;bike.lossRisk=1;bike.speed*=.3;}
 else if(!bike.crashed)bike.speed=0;
 bike.latAccel=0;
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
 return bike;
}
