import test from 'node:test';
import assert from 'node:assert/strict';
import {createBike,stepBike} from '../src/physics.js';
import {beginCrash,fallFrame,updateRearSlide} from '../src/crash-dynamics.js';
import {remountFrame} from '../src/remount.js';
test('rear grip returning after a substantial sustained slide can cause a high-side',()=>{
 const b=createBike();Object.assign(b,{speed:35,lean:.9,steer:.9});
 for(let i=0;i<100;i++)stepBike(b,{steer:.9,throttle:1},1/120,'runoff');
 assert.equal(b.crashed,false);assert.ok(b.rearSlide>.72);
 for(let i=0;i<120&&!b.crashed;i++)stepBike(b,{steer:.585,throttle:0},1/120,'asphalt');
 assert.equal(b.crashKind,'high-side');assert.equal(b.crashed,true);assert.equal(b.crashSide,-1);
 const speed=b.speed;for(let i=0;i<120;i++)stepBike(b,{throttle:1},1/120);
 assert.ok(b.speed<speed);assert.ok(Math.abs(b.crashYaw)<=.85);
});
test('light slip, or grip recovery when upright, cannot trigger a high-side',()=>{
 const b=createBike();Object.assign(b,{speed:30,lean:.8,rearSlide:.25,throttle:1});
 assert.equal(updateRearSlide(b,{demand:1},{demand:.8},1/120),false);
 b.rearSlide=.9;b.lean=0;assert.equal(updateRearSlide(b,{demand:.8},{demand:.8},1/120),false);
});
test('high-side fall separates rider through a bounded airborne phase and ends in remount pose',()=>{
 const b=createBike();Object.assign(b,{speed:30,lean:.8});beginCrash(b,'high-side',-1);
 const fallen=remountFrame(0,-1);b.slideTime=.56;
 const mid=fallFrame(b,fallen);assert.ok(mid.hip[1]>fallen.hip[1]+.7);
 b.slideTime=2;const end=fallFrame(b,fallen);end.hip.forEach((v,i)=>assert.ok(Math.abs(v-fallen.hip[i])<1e-8));
 assert.equal(end.roll,fallen.roll);assert.equal(beginCrash(b,'impact'),false);
});
import {advanceRiderSlide,riderSlideSpeed,riderOffset,detachedRiderFrame,approachRiderFrame,recoveryRiseDuration} from '../src/crash-dynamics.js';
import {createCourse,nearest} from '../src/course.js';
import {stepOnCourse,constrainRider,recoveryClock,recoverBike} from '../src/course-physics.js';
test('detached rider slides independently, stops without reversing or following the bike, and safely rejoins',()=>{
 const course=createCourse('straight'),b=createBike({x:0,z:300,heading:0});
 b.speed=28;b.lean=.9;beginCrash(b,'low-side',1);
 let peak=0;
 for(let i=0;i<120*10;i++){
  stepOnCourse(b,{},1/120,course);peak=Math.max(peak,Math.hypot(...riderOffset(b)));
 }
 assert.ok(peak>3);assert.equal(b.speed,0);assert.ok(riderSlideSpeed(b)<.001);
 const r={...b.riderSlide};stepOnCourse(b,{},1/120,course);assert.deepEqual(b.riderSlide,r);
 const p=riderOffset(b);assert.deepEqual(detachedRiderFrame(b,remountFrame(0)).hip.filter((_,i)=>i!==1),p);
 assert.ok(recoveryRiseDuration(b)>.65);
 b.remount=.65;const target=remountFrame(.65,1);assert.deepEqual(approachRiderFrame(b,target),target);
 assert.equal(recoverBike(course,b),true);assert.equal(b.riderSlide,null);
});
test('rider friction depends on surface and rider recovery cannot begin during the slide',()=>{
 const a={x:0,z:0,vx:0,vz:16},b={...a};
 for(let i=0;i<120;i++){advanceRiderSlide(a,1/120,'asphalt');advanceRiderSlide(b,1/120,'grass');}
 assert.ok(a.vz<b.vz&&a.z<b.z);
 const bike=createBike();bike.crashed=true;bike.riderSlide=bike.speed?null:{...b};assert.equal(recoveryClock(bike,1,1),0);
});
test('detached rider cannot cross either Alder guardrail',()=>{
 const c=createCourse('alder'),seg=c.segments[120],limit=c.width/2+6.15;
 for(const side of [-1,1]){
  const nx=seg.dz/seg.len*side,nz=-seg.dx/seg.len*side;
  const r={x:seg.a.x+seg.dx*.5+nx*(limit+1),z:seg.a.z+seg.dz*.5+nz*(limit+1),vx:nx*12,vz:nz*12};
  assert.equal(constrainRider(c,r),true);assert.ok(nearest(c,r.x,r.z).distance<limit+.1);
  assert.ok(r.vx*nx+r.vz*nz<=0);
 }
});
