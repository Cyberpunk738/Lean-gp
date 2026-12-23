import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,roadAt,nearest} from '../src/course.js';
import {createBike,stepBike} from '../src/physics.js';
import {recoverBike,recoveryClock,RECOVERY_DELAY} from '../src/course-physics.js';
import {createRace,resetEntrant,routePoint} from '../src/race.js';

test('recover a fallen bike close to the crash on Alder, preserving consumables and odometer',()=>{
 const course=createCourse('alder'),seg=course.segments[165],n=course.width/2+6;
 const b=createBike({x:seg.a.x+seg.dz/seg.len*n,z:seg.a.z-seg.dx/seg.len*n,heading:seg.heading});
 Object.assign(b,{crashed:true,lean:1.49,speed:0,gear:4,fuel:11,frontWear:.3,frontTemp:83,distance:674,elapsed:50});
 const along=nearest(course,b.x,b.z).along;
 assert.equal(recoverBike(course,b),true);
 assert.equal(b.crashed,false);assert.equal(b.lean,0);assert.equal(b.gear,1);assert.equal(b.speed,0);
 assert.equal(b.fuel,11);assert.equal(b.frontWear,.3);assert.equal(b.frontTemp,83);assert.equal(b.distance,674);assert.equal(b.elapsed,50);
 assert.equal(roadAt(course,b.x,b.z).surface,'asphalt');assert.ok(Math.abs(nearest(course,b.x,b.z).along-along)<3);
 assert.ok(Math.abs(b.roadHeight-roadAt(course,b.x,b.z,b.heading).height)<1e-9);
 for(let i=0;i<120;i++)stepBike(b,{throttle:1},1/120);
 assert.ok(b.speed>1);assert.equal(b.crashed,false);
});
test('recovery timer only counts when crashed and stopped',()=>{
 const b=createBike();b.crashed=true;b.speed=15;assert.equal(recoveryClock(b,1,1),0);
 b.speed=0;let elapsed=0;for(let i=0;i<RECOVERY_DELAY*120+1;i++)elapsed=recoveryClock(b,elapsed,1/120);
 assert.equal(elapsed,RECOVERY_DELAY);b.crashed=false;assert.equal(recoveryClock(b,elapsed,1),0);
});
test('race recovery avoids nearby traffic, invalidates lap and does not gain race progress',()=>{
 const r=createRace(createCourse('alder')),e=r.player;
 Object.assign(e.bike,routePoint(r.route,175,12),{crashed:true,lean:1.49,fuel:9,speed:0});
 const progress=e.progress;const gates=e.nextGate;
 assert.equal(resetEntrant(r,e),true);assert.equal(e.penalty,3);assert.equal(e.valid,false);
 assert.equal(e.progress,progress);assert.equal(e.nextGate,gates);assert.equal(e.bike.fuel,9);
 assert.equal(e.bike.crashed,false);
 const crash={...e.bike,crashed:true};const n=nearest(r.course,crash.x,crash.z),traffic=[-5,0,5].map(l=>routePoint(r.route,n.along,l));
 assert.equal(recoverBike(r.course,crash,traffic),false);assert.equal(crash.crashed,true);
});
test('straight-end recovery does not wrap rider back to starting line',()=>{
 const course=createCourse('straight'),b=createBike({x:20,z:1150,heading:0});b.crashed=true;
 assert.equal(recoverBike(course,b),true);assert.ok(b.z>=1090);assert.equal(b.crashed,false);
});

import {resolveTrackBoundary} from '../src/course-physics.js';
test('guardrail impact keeps bike centre and falling rider inside collision corridor on both sides',()=>{
 const c=createCourse('alder'),seg=c.segments[165],limit=c.width/2+7.05;
 for(const side of [-1,1]){
  const at=l=>({x:seg.a.x+seg.dx*.5+seg.dz/seg.len*l,z:seg.a.z+seg.dz*.5-seg.dx/seg.len*l,heading:seg.heading});
  const before=at(side*(limit-2)),after=at(side*(limit+.1)),bike=createBike(after);
  bike.speed=25;bike.lean=side*.7;
  assert.equal(resolveTrackBoundary(c,roadAt(c,before.x,before.z),bike,roadAt(c,after.x,after.z)),true);
  assert.equal(bike.crashKind,'impact');assert.equal(bike.crashSide,-side);
  assert.ok(nearest(c,bike.x,bike.z).distance<limit-1.35);
 }
});
