import test from 'node:test';import assert from 'node:assert/strict';
import {createBike} from '../src/physics.js';
import {dustRate} from '../src/surface-effects.js';
test('runoff dust is speed, surface and preset dependent and bounded',()=>{
 const b=createBike();b.speed=30;b.throttle=1;
 assert.equal(dustRate(b),0);b.surface='gravel';
 assert.equal(dustRate(b,'performance'),28);assert.equal(dustRate(b,'quality'),72);
 b.surface='grass';assert.ok(dustRate(b)<48);b.speed=0;assert.equal(dustRate(b),0);
});
