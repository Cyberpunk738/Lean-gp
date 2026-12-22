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
