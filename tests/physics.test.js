import test from 'node:test';
import assert from 'node:assert/strict';
import { createBike, stepBike, FixedStepper, C } from '../src/physics.js';
import {createCourse, surfaceAt, nearest} from '../src/course.js';
const dt=1/120,run=(s,i,seconds,surface='asphalt')=>{for(let n=0;n<Math.round(seconds/dt);n++)stepBike(s,i,dt,surface);return s};
test('standstill is stable',()=>{const b=run(createBike(),{},3);assert.equal(b.speed,0);assert.equal(b.x,0);assert.equal(b.z,0)});
test('0–100 target and automatic shifting',()=>{const b=createBike();while(b.speed<100/3.6&&b.elapsed<10)stepBike(b,{throttle:1},dt);console.log('0–100:',b.elapsed.toFixed(3),'s');assert.ok(b.elapsed>2.7&&b.elapsed<3.6);run(b,{throttle:1},40);console.log('terminal sample:',(b.speed*3.6).toFixed(1),'km/h, gear',b.gear);assert.ok(b.gear>=5);assert.ok(b.speed*3.6>300&&b.speed*3.6<380)});
test('100–0 braking with progressive input',()=>{const b=createBike();b.speed=100/3.6;while(b.speed>.1&&b.elapsed<10)stepBike(b,{brake:1},dt);console.log('100–0:',b.distance.toFixed(2),'m');assert.ok(b.distance>35&&b.distance<45)});
test('fixed step independent of render frequency',()=>{const results=[30,60,120].map(hz=>{const b=createBike(),f=new FixedStepper();for(let i=0;i<hz*10;i++)f.advance(1/hz,d=>stepBike(b,{throttle:1,steer:.25},d));return b});for(const b of results.slice(1)){assert.ok(Math.abs(b.speed-results[0].speed)<1e-8);assert.ok(Math.abs(b.x-results[0].x)<1e-8)}});
test('steering yields signed lean and heading change',()=>{const b=createBike();b.speed=30;run(b,{steer:.65},1);assert.ok(b.x>0&&b.heading>0&&b.lean>0);assert.ok(b.lean<C.maxLean)});
test('combined demand and reduced grip on gravel',()=>{const a=createBike(),b=createBike();a.speed=b.speed=45;a.lean=b.lean=.75;a.steer=b.steer=.8;run(a,{steer:.8,brake:1},.5);run(b,{steer:.8,brake:1},.5,'gravel');assert.ok(b.grip>a.grip&&b.slip>a.slip);assert.ok(Math.abs(b.latAccel)<Math.abs(a.latAccel))});
test('manual shift stays within bounds',()=>{const b=createBike();run(b,{automatic:false,shift:-1},1);assert.equal(b.gear,1);run(b,{automatic:false,shift:1},2);assert.equal(b.gear,6)});
test('course surface queries',()=>{const c=createCourse('straight');assert.equal(surfaceAt(c,0,100),'asphalt');assert.equal(surfaceAt(c,9,100),'gravel');assert.equal(surfaceAt(c,20,100),'grass');assert.equal(nearest(c,2,200).distance,2);const s=createCourse('skid');assert.equal(surfaceAt(s,0,0),'asphalt')});
test('15 min deterministic variable input remains finite',()=>{const b=createBike();for(let i=0;i<120*900;i++){const t=i*dt;stepBike(b,{throttle:.5+.5*Math.sin(t*.2),brake:Math.max(0,Math.sin(t*.9)*.5),steer:Math.sin(t*.4)},dt,i%500<80?'grass':'asphalt');assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.z)&&Number.isFinite(b.speed)&&b.speed>=0)}});
test('roll reversal is bounded and steering is speed dependent',()=>{
 const slow=createBike();slow.speed=2;run(slow,{steer:1},.7);
 const fast=createBike();fast.speed=45;run(fast,{steer:1},.7);
 assert.ok(Math.abs(slow.steeringAngle)>Math.abs(fast.steeringAngle)*3);
 assert.ok(fast.leanRate<=2.6);const before=fast.lean;stepBike(fast,{steer:-1},dt);
 assert.ok(Math.abs(fast.lean-before)<=2.6*dt+1e-9);
 run(fast,{steer:-1},2);assert.ok(fast.lean<0);
});
test('separate tyre budgets preserve friction ellipse and react to unloading',async()=>{
 const {tyreBudget,normalFront}=await import('../src/physics.js');
 const loaded=tyreBudget(8,7,.85),unloaded=tyreBudget(8,7,.15);
 for(const t of [loaded,unloaded])assert.ok(Math.hypot(t.longitudinal/t.maxX,t.lateral/t.maxY)<=1+1e-10);
 assert.ok(unloaded.demand>loaded.demand);assert.ok(normalFront(-8)>C.staticFront);assert.ok(normalFront(8)<C.staticFront);
});
test('braking compresses front, acceleration shifts rear and assistance responds',()=>{
 const launch=createBike();run(launch,{throttle:1},2);assert.ok(launch.frontLoad<.3&&launch.rearTravel>.04);
 const brake=createBike();brake.speed=40;run(brake,{brake:1,rearBrake:1},.8);
 assert.ok(brake.frontLoad>.8&&brake.frontTravel>.06&&brake.abs>0);
});
test('steep lean on low grip can trigger a recoverable slide',()=>{
 const b=createBike();b.speed=45;run(b,{steer:1,throttle:1},4,'gravel');
 assert.equal(b.crashed,true);const before=b.speed;run(b,{throttle:1},1,'gravel');assert.ok(b.speed<before);
 assert.equal(createBike().crashed,false);
});
test('longitudinal slope changes speed and banking supports lateral force',()=>{
 const up=createBike(),down=createBike();up.speed=down.speed=40;
 for(let i=0;i<120;i++){stepBike(up,{},dt,{surface:'asphalt',grade:.08});stepBike(down,{},dt,{surface:'asphalt',grade:-.08});}
 assert.ok(down.speed>up.speed+1.3);
 const flat=createBike(),bank=createBike();flat.speed=bank.speed=40;
 for(let i=0;i<100;i++){stepBike(flat,{steer:.7},dt,{surface:'asphalt'});stepBike(bank,{steer:.7},dt,{surface:'asphalt',bank:.08});}
 assert.ok(bank.grip<flat.grip);
});
test('low-speed balance uses steering curvature instead of racing lean and transitions smoothly',async()=>{
 const {steeringBalance}=await import('../src/physics.js');
 const still=steeringBalance(1,0),walking=steeringBalance(1,2),slow=steeringBalance(1,7),fast=steeringBalance(1,11);
 assert.equal(still.lean,0);assert.ok(walking.lean>0&&walking.lean<.14);
 assert.ok(slow.lean>.45&&slow.lean<.85);
 assert.ok(Math.abs(fast.lean-C.maxLean)<1e-10);
 for(let v=0;v<20;v+=.05){
  const a=steeringBalance(.8,v),b=steeringBalance(-.8,v);
  assert.ok(Math.abs(a.lean+b.lean)<1e-10);
  assert.ok(Math.abs(a.lean-steeringBalance(.8,v+.05).lean)<.025);
 }
 const b=createBike();b.speed=2;run(b,{steer:1},.75);
 assert.ok(b.lean<.15&&b.lean>0&&b.steeringAngle>.15);
});
