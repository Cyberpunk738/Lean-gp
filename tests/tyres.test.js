import test from 'node:test';import assert from 'node:assert/strict';
import {createBike,stepBike,C} from '../src/physics.js';
import {tyreCondition,updateTyre,burnFuel} from '../src/tyres.js';
import {createRace,resetEntrant} from '../src/race.js';import {createCourse} from '../src/course.js';
test('warm slicks grip better than cold or overheated slicks, wear reduces grip',()=>{
 assert.equal(tyreCondition(80,0),1);assert.ok(tyreCondition(25,0)<.86);assert.ok(tyreCondition(140,0)<.85);assert.ok(tyreCondition(80,.8)<.86);
});
test('slipping loaded tyre heats and wears faster, stationary tyre cools',()=>{
 let hot={temp:80,wear:0},idle={...hot};
 for(let i=0;i<120*60;i++){hot=updateTyre(hot.temp,hot.wear,1/120,{speed:45,demand:1.45,load:.7});idle=updateTyre(idle.temp,idle.wear,1/120,{speed:0});}
 assert.ok(hot.temp>95&&hot.wear>.003);assert.ok(idle.temp<80&&idle.wear===0);
});
test('fuel burn tracks power, fuel cannot go negative and empty bike cannot accelerate',()=>{
 assert.ok(burnFuel(17,150000,60)<16.4);assert.ok(burnFuel(17,0,60)>16.9);assert.equal(burnFuel(.01,150000,60),0);
 const b=createBike();b.fuel=0;for(let i=0;i<120;i++)stepBike(b,{throttle:1},1/120);assert.equal(b.speed,0);
});
test('rider mass shifts inward and achieves greater effective lean than chassis, condition persists across race recovery',()=>{
 const b=createBike();b.speed=35;for(let i=0;i<120;i++)stepBike(b,{steer:.8,throttle:.25},1/120);
 assert.ok(b.hangOff>.6&&b.effectiveLean>b.lean+.045);assert.ok(b.lean<C.maxLean);
 const r=createRace(createCourse('alder'));r.player.bike.fuel=8;r.player.bike.frontWear=.4;resetEntrant(r,r.player);
 assert.equal(r.player.bike.fuel,8);assert.equal(r.player.bike.frontWear,.4);
});
test('cold tyres produce reduced braking performance under equal input',()=>{
 const warm=createBike(),cold=createBike();warm.speed=cold.speed=45;cold.frontTemp=cold.rearTemp=25;
 for(let i=0;i<100;i++){stepBike(warm,{brake:1},1/120);stepBike(cold,{brake:1},1/120);}
 assert.ok(cold.speed>warm.speed+.3);
});
