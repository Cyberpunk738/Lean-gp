import test from 'node:test';import assert from 'node:assert/strict';
import {remountFrame,REMOUNT_DURATION} from '../src/remount.js';
import {createBike,stepBike} from '../src/physics.js';
test('remount progresses through rise, lift, swing and seated poses with mirrored sides',()=>{
 const start=remountFrame(0),end=remountFrame(REMOUNT_DURATION);
 assert.ok(start.hip[0]>.9&&start.roll>1&&start.lift===0);
 assert.equal(end.lift,1);assert.equal(end.hip[0],0);assert.equal(end.roll,0);assert.equal(end.weights[1][0],0);
 let last=0;
 for(let t=0;t<=REMOUNT_DURATION;t+=.01){
  const a=remountFrame(t,1),b=remountFrame(t,-1);assert.ok(a.lift>=last-1e-10);last=a.lift;
  assert.equal(a.hip[0],-b.hip[0]);assert.equal(a.roll,-b.roll);
  assert.ok(Math.abs(a.weights.reduce((s,w)=>s+w[1],0)-1)<1e-8);
 }
 assert.equal(remountFrame(3.45,1).weights[1][0],11);assert.equal(remountFrame(3.45,-1).weights[1][0],12);
});
test('front brake produces bounded stand-up response and independent tyre slip estimates',()=>{
 const a=createBike(),b=createBike();a.speed=b.speed=40;
 for(let i=0;i<100;i++){stepBike(a,{steer:.55},1/120);stepBike(b,{steer:.55},1/120)}
 for(let i=0;i<60;i++){stepBike(a,{steer:.55},1/120);stepBike(b,{steer:.55,brake:.8},1/120)}
 assert.ok(b.brakeStandUp>0&&b.brakeStandUp<=.13);assert.ok(b.lean<a.lean);
 assert.ok(Math.abs(b.frontSlipAngle)>0&&Math.abs(b.rearSlipAngle)>0);
 assert.ok(Math.abs(b.frontSlipAngle-b.rearSlipAngle)>1e-4);
});
test('fallen rider begins separated from bike and approaches the bars for lifting',()=>{
 const start=remountFrame(0,1),crouch=remountFrame(1.35,1),mounted=remountFrame(REMOUNT_DURATION,1);
 assert.ok(start.hip[0]>=1.4&&crouch.hip[0]<start.hip[0]);
 assert.equal(mounted.hip[0],0);
});
