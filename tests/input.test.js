import test from 'node:test';
import assert from 'node:assert/strict';
import {readGamepad} from '../src/input.js';
const pad=()=>({connected:true,mapping:'standard',axes:[0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))});
test('standard controller maps all analogue inputs and rescales deadzone',()=>{
 const p=pad();p.axes[0]=.13;p.buttons[7].value=.7;p.buttons[6].value=.4;p.buttons[0].value=.5;
 let r=readGamepad(p);assert.equal(r.steer,0);assert.equal(r.throttle,.7);assert.equal(r.brake,.4);assert.equal(r.rearBrake,.5);
 p.axes[0]=-.565;r=readGamepad(p);assert.ok(Math.abs(r.steer+.5)<1e-8);
 p.axes[0]=1;assert.equal(readGamepad(p).steer,1);
});
test('shift, reset, camera and pause are edge-triggered',()=>{
 const p=pad();for(const i of [1,3,4,5,8,9])p.buttons[i].pressed=true;
 const first=readGamepad(p);assert.equal(first.actions.length,6);assert.deepEqual(readGamepad(p,first.buttons).actions,[]);
 p.buttons[5].pressed=false;const released=readGamepad(p,first.buttons);p.buttons[5].pressed=true;assert.deepEqual(readGamepad(p,released.buttons).actions,['up']);
});
test('disconnected or unmapped gamepad generates neutral input',()=>{
 for(const p of [null,{...pad(),connected:false},{...pad(),mapping:''}])assert.equal(readGamepad(p).throttle,0);
});

import {keyboardSteer,steeringCommand} from '../src/input.js';
test('keyboard taps are small, sustained inputs unlock full lean, release and direction changes are safe',()=>{
 for(const speed of [10,45,85]){
  let v=0;for(let i=0;i<12;i++)v=keyboardSteer(v,1,speed,1/120);
  assert.ok(steeringCommand(v,0)<.18);
  for(let i=0;i<150;i++)v=keyboardSteer(v,1,speed,1/120);
  assert.equal(v,1);
  const reversed=keyboardSteer(v,-1,speed,1/120);assert.ok(reversed<0&&reversed>-.025);
  for(let i=0;i<60;i++)v=keyboardSteer(v,0,speed,1/120);
  assert.ok(v<.01);
 }
 assert.equal(steeringCommand(0,.6),.6);assert.equal(steeringCommand(1,1),1);
});
