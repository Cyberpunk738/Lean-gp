import test from 'node:test';import assert from 'node:assert/strict';
import {nextResolutionScale} from '../src/performance.js';import {FixedStepper,createBike,stepBike} from '../src/physics.js';
test('balanced resolution adapts slowly and stays within bounds',()=>{
 assert.equal(nextResolutionScale(1,60),1);assert.equal(nextResolutionScale(2.4,12),2.4);assert.equal(nextResolutionScale(1.5,48),1.5);assert.ok(nextResolutionScale(1.5,20)>1.5);assert.ok(nextResolutionScale(1.5,65)<1.5);
});
test('fixed step catches up at five fps, and caps runaway catch-up',()=>{
 const results=[5,30,120].map(hz=>{const b=createBike(),f=new FixedStepper();for(let i=0;i<hz*3;i++)f.advance(1/hz,d=>stepBike(b,{throttle:1,steer:.2},d));return b;});
 assert.ok(Math.abs(results[0].x-results[2].x)<1e-7);const f=new FixedStepper();assert.equal(f.advance(100,()=>{}),30);
});
