import test from 'node:test';import assert from 'node:assert/strict';
import {engineMix,relativeVoice,firingSpectrum} from '../src/audio-mix.js';import {createBike} from '../src/physics.js';
test('engine mix responds to load, rpm, shift cuts and road surfaces',()=>{
 const b=createBike(),idle=engineMix(b);b.rpm=16000;b.throttle=1;b.speed=80;const fast=engineMix(b);
 assert.ok(fast.frequency>idle.frequency*8);assert.ok(fast.volume>idle.volume&&fast.wind>idle.wind);
 b.shiftCooldown=.1;assert.ok(engineMix(b).volume<fast.volume);
 b.surface='gravel';assert.ok(engineMix(b).road>fast.road);
 const {real,imag}=firingSpectrum();assert.equal(real.length,49);assert.equal(imag[0],0);assert.ok(real.every(Number.isFinite));
});
test('opponent volume, panning and Doppler reflect relative motion',()=>{
 const p=createBike(),a=createBike({x:5,z:-20,heading:0});a.speed=50;p.speed=20;
 const close=relativeVoice(p,a);assert.ok(close.pan>0&&close.closing>0&&close.doppler>1);
 a.z=-200;assert.ok(relativeVoice(p,a).gain<close.gain);
 a.z=20;assert.ok(relativeVoice(p,a).doppler<1);
});

test('layered engine voices distinguish power, overrun, shift and crash scrape',()=>{
 const b=createBike();b.rpm=14500;b.speed=60;b.throttle=1;b.gear=4;const power=engineMix(b);
 b.throttle=0;const coast=engineMix(b);assert.ok(power.exhaustLoad>coast.exhaustLoad);assert.ok(coast.exhaustCoast>power.exhaustCoast);assert.ok(coast.overrun>power.overrun);
 b.throttle=1;b.shiftCooldown=.1;assert.ok(engineMix(b).exhaustLoad<power.exhaustLoad);
 b.crashed=true;assert.ok(engineMix(b).scrape>0);b.speed=0;assert.equal(engineMix(b).scrape,0);
 assert.ok(power.mechanical>0&&power.whine>0&&Number.isFinite(power.whineFrequency));
});
