import test from 'node:test';import assert from 'node:assert/strict';
import {createBike,stepBike} from '../src/physics.js';
import {updateSuspension,chassisContact,tyreSupport} from '../src/suspension.js';
import {solveLimb} from '../src/rider-ik.js';
test('effective wheel rates settle at sag and recover from loading',()=>{
 const b=createBike();for(let i=0;i<240;i++)updateSuspension(b,1/120,.86,1);
 assert.ok(b.frontTravel>.06&&b.rearTravel<.02);
 for(let i=0;i<240;i++)updateSuspension(b,1/120,.49,1);
 assert.ok(Math.abs(b.frontTravel-.035)<.0001&&Math.abs(b.rearTravel-.035)<.0001);
});
test('crest unloads both tyres, valley compresses both',()=>{
 const up=createBike(),down=createBike();up.speed=down.speed=65;
 for(let i=0;i<90;i++){stepBike(up,{},1/120,{verticalCurvature:-.001});stepBike(down,{},1/120,{verticalCurvature:.001});}
 assert.ok(up.verticalG<1&&down.verticalG>1);
 assert.ok(down.frontTravel>up.frontTravel&&down.rearTravel>up.rearTravel);
});
test('chassis fits rounded tyre shoulder contact under lean, camber and brake dive',()=>{
 for(const lean of [-1,-.4,0,.4,1])for(const bank of [-.07,0,.07])for(const [f,r] of [[.035,.035],[.08,.01],[.01,.07]]){
  const q=chassisContact(lean,bank,f,r);
  assert.ok(q.frontGap<.002&&q.rearGap<.002);assert.ok(Number.isFinite(q.heave));
 }
 assert.ok(chassisContact(0,0,.08,.01).pitch>.04);
 assert.ok(chassisContact(0,0,.01,.07).pitch<-.03);
 assert.ok(tyreSupport('front',1)<tyreSupport('front',0));
});
test('two-link contact solver preserves lengths, reaches target and clamps impossible targets',()=>{
 const a=[0,0,0],b=[.5,.3,0],c=[1,0,0],goal=[.8,.2,.2],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const s=solveLimb(a,b,c,goal);
 assert.ok(dist(s.end,goal)<1e-8);assert.ok(Math.abs(dist(a,s.joint)-dist(a,b))<1e-8);
 assert.ok(Math.abs(dist(s.joint,s.end)-dist(b,c))<1e-8);
 assert.ok(dist(a,solveLimb(a,b,c,[4,0,0]).end)<1.17);
});
test('different source tyre radii produce continuous matching rolling distance',async()=>{
 const {wheelSpinAngles,tyreSupport}=await import('../src/suspension.js');
 const d=10,angles=wheelSpinAngles(d/.325);
 assert.ok(angles[1]>angles[0]);assert.ok(Math.abs(angles[0]*tyreSupport('rear',0)-d)<1e-10);
 assert.ok(Math.abs(angles[1]*tyreSupport('front',0)-d)<1e-10);
 assert.deepEqual(wheelSpinAngles(0),[0,0]);
});
