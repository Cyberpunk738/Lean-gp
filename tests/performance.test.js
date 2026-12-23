import test from 'node:test';import assert from 'node:assert/strict';
import {nextResolutionScale} from '../src/performance.js';import {FixedStepper,createBike,stepBike} from '../src/physics.js';
test('balanced resolution adapts slowly and stays within bounds',()=>{
 assert.equal(nextResolutionScale(1,60),1);assert.equal(nextResolutionScale(2.4,12),2.4);assert.equal(nextResolutionScale(1.5,48),1.5);assert.ok(nextResolutionScale(1.5,20)>1.5);assert.ok(nextResolutionScale(1.5,65)<1.5);
});
test('fixed step catches up at five fps, and caps runaway catch-up',()=>{
 const results=[5,30,120].map(hz=>{const b=createBike(),f=new FixedStepper();for(let i=0;i<hz*3;i++)f.advance(1/hz,d=>stepBike(b,{throttle:1,steer:.2},d));return b;});
 assert.ok(Math.abs(results[0].x-results[2].x)<1e-7);const f=new FixedStepper();assert.equal(f.advance(100,()=>{}),30);
});

test('spatial index matches exhaustive nearest segment queries exactly',async()=>{
 const {createCourse,nearest,nearestBrute}=await import('../src/course.js');
 let seed=42;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(const id of ['straight','oval','alder','skid']){
  const c=createCourse(id);
  for(let i=0;i<3500;i++){
   const p=c.pts[Math.floor(rand()*c.pts.length)],radius=i%2?22:180;
   const x=p.x+(rand()-.5)*radius,z=p.z+(rand()-.5)*radius;
   assert.deepEqual(nearest(c,x,z),nearestBrute(c,x,z));
  }
 }
});
test('discarded wall-clock time is explicit and not accumulated into a physics backlog',()=>{
 const f=new FixedStepper();assert.equal(f.advance(.4,()=>{}),30);assert.ok(Math.abs(f.droppedTime-.15)<1e-8);
 assert.equal(f.advance(1/60,()=>{}),2);
});
test('slower render frames retain fixed 120 Hz simulation through a bounded half-second catch-up',()=>{
 const f=new FixedStepper(120,.5);assert.equal(f.advance(.4,()=>{}),48);
 assert.equal(f.droppedTime,0);assert.equal(f.advance(2,()=>{}),60);assert.equal(f.droppedTime,1.5);
});
