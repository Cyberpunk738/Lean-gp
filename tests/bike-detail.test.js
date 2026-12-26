import test from 'node:test';
import assert from 'node:assert/strict';
import {projectedUV,dashboardValues} from '../src/bike-detail.js';
import {createBike,C} from '../src/physics.js';
test('geometry projection fits the authored material into normalized UV space',()=>{
 const p=new Float32Array([-2,3,-5,2,7,8,0,5,1.5]);
 assert.deepEqual(Array.from(projectedUV(p,2,1)),[0,0,1,1,.5,.5]);
 assert.deepEqual(Array.from(projectedUV(p,0,1)),[0,0,1,1,.5,.5]);
 assert.ok(Array.from(projectedUV([0,0,0,0,0,0],0,1)).every(Number.isFinite));
});
test('physical instrument reads live speed, gear, revs and control intervention',()=>{
 const b=createBike();assert.equal(dashboardValues(b).speed,0);
 Object.assign(b,{speed:100/3.6,gear:3,rpm:16200,tc:.2,abs:.01});
 const d=dashboardValues(b);assert.equal(d.speed,100);assert.equal(d.gear,3);assert.ok(Math.abs(d.rpm-.9)<1e-9);assert.equal(d.shift,true);assert.equal(d.tc,true);assert.equal(d.abs,false);
 b.rpm=C.redline*2;b.speed=-10;const capped=dashboardValues(b);assert.equal(capped.rpm,1);assert.equal(capped.speed,0);
});
