import test from 'node:test';import assert from 'node:assert/strict';
import {poseWeights,createPoseState,updatePose} from '../src/rider-pose.js';import {createBike,C} from '../src/physics.js';
test('pose lattice corners and neutral are distinct',()=>{
 assert.deepEqual(poseWeights(0,0),[[0,1]]);assert.deepEqual(poseWeights(-1,-1),[[4,1]]);assert.deepEqual(poseWeights(1,1),[[8,1]]);
 for(let x=-1;x<=1;x+=.07)for(let y=-1;y<=1;y+=.09)assert.ok(Math.abs(poseWeights(x,y).reduce((s,[,w])=>s+w,0)-1)<1e-8);
});
test('rider tucks at speed, raises under brake and shifts with lean',()=>{
 const b=createBike();b.speed=70;b.throttle=1;b.lean=C.maxLean/2;let s=createPoseState();updatePose(s,b,1,true);
 assert.ok(s.stance<-.9&&s.lean===.5);b.brake=1;b.frontLoad=.9;b.frontTravel=.075;b.rearTravel=.012;updatePose(s,b,1,true);assert.ok(s.stance>.9&&s.pitch>0);
 b.speed=0;b.brake=0;b.lean=0;updatePose(s,b,1,true);assert.equal(s.stance,0);assert.equal(s.lean,0);
});
test('rider looks into the requested turn before maximum chassis lean, and looks forward at rest',()=>{
 const b=createBike(),s=createPoseState();b.speed=40;b.steer=.65;b.leanRate=.5;
 updatePose(s,b,.1,true);assert.ok(s.look>.1&&s.look<=.29);
 b.steer=-.65;b.leanRate=-.5;updatePose(s,b,.1,true);assert.ok(s.look<-.1&&s.look>=-.29);
 b.speed=0;updatePose(s,b,.1,true);assert.equal(Math.abs(s.look),0);
});
test('stationary rider lowers a support foot and retracts it as the motorcycle moves',()=>{
 const b=createBike(),s=createPoseState();
 updatePose(s,b,.1,true);assert.equal(s.footDown,1);
 b.speed=1.7;updatePose(s,b,.1,true);assert.equal(s.footDown,.5);
 b.speed=7;updatePose(s,b,.1,true);assert.equal(s.footDown,0);
 b.speed=0;b.lean=.5;updatePose(s,b,.1,true);assert.equal(s.footDown,0);
});
test('support foot follows lean direction and retracts without an instant leg swap',()=>{
 const b=createBike(),s=createPoseState();
 updatePose(s,b,.1,true);assert.equal(s.footLeft,1);assert.equal(s.footRight,0);
 b.steer=.8;updatePose(s,b,1/120);assert.ok(s.footLeft>.9&&s.footRight>0&&s.footRight<.1);
 updatePose(s,b,1,true);assert.equal(s.footRight,1);assert.equal(s.footLeft,0);
 b.steer=.1;updatePose(s,b,1,true);assert.equal(s.footRight,1);
 b.speed=15;updatePose(s,b,1,true);assert.equal(s.footRight,0);assert.equal(s.footDown,0);
 b.speed=0;b.steer=-.8;updatePose(s,b,1,true);assert.equal(s.footLeft,1);
});
test('stronger tuck at intermediate speed releases promptly under braking',()=>{
 const b=createBike(),s=createPoseState();b.speed=100/3.6;b.throttle=1;
 updatePose(s,b,1,true);assert.ok(s.stance<-.5);
 const tuck=s.stance;b.brake=1;b.accel=-8;
 updatePose(s,b,.15);assert.ok(s.stance>0&&s.stance>tuck+.65);
 b.brake=0;b.accel=0;b.throttle=1;updatePose(s,b,.5);assert.ok(s.stance<-.4);
});
