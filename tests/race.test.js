import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,stepRace,aiInput,resetEntrant,standings,routePoint,updateProgress} from '../src/race.js';
import {createCourse,nearest} from '../src/course.js';
test('race grid has unique spawns and countdown prevents driving',()=>{
 const r=createRace(createCourse('oval'));assert.equal(r.entrants.length,8);assert.equal(new Set(r.entrants.map(e=>e.bike.x+','+e.bike.z)).size,8);
 const z=r.player.bike.z;for(let i=0;i<120;i++)stepRace(r,{throttle:1},1/120);assert.equal(r.player.bike.z,z);assert.equal(r.phase,'grid')
});
test('all eight simulated riders can complete three laps',()=>{
 const r=createRace(createCourse('oval'),{laps:3});
 // Drive the player with the same controller to test the complete race path.
 for(let i=0;i<120*160;i++){stepRace(r,aiInput(r,r.player),1/120);if(r.phase==='finished')break}
 assert.equal(r.phase,'finished');assert.equal(r.player.lap,3);
 assert.ok(r.entrants.filter(e=>e.finish!==null).length>=2);
 assert.equal(r.entrants.filter(e=>e.lap>=2).length,8);
 assert.equal(r.entrants.filter(e=>e.penalty>0).length,0);
 for(let i=0;i<120*35;i++){if(r.entrants.every(e=>e.finish!==null))break;r.phase='racing';stepRace(r,{},1/120)}
 assert.equal(r.entrants.filter(e=>e.finish!==null).length,8);
 assert.equal(standings(r).length,8);
});
test('reset costs time and invalidates lap without crediting distance',()=>{
 const r=createRace(createCourse('oval'));const p=r.player;const progress=p.progress;p.bike.x=120;resetEntrant(r,p);assert.equal(p.penalty,3);assert.equal(p.valid,false);assert.equal(p.progress,progress)
});
test('off track accumulates a penalty, invalid lap and cannot count skipped gates',()=>{
 const r=createRace(createCourse('oval'));const p=r.player;p.bike.x=-100;
 for(let i=0;i<180;i++)updateProgress(r,p,1/120);
 assert.ok(p.penalty>=1);assert.equal(p.valid,false);assert.equal(p.lap,0)
});
test('time trial has no opponents and accepts completed lap',()=>{
 const r=createRace(createCourse('oval'),{mode:'time'});assert.equal(r.entrants.length,1);
 for(let i=0;i<120*80;i++){stepRace(r,aiInput(r,r.player),1/120);if(r.player.lap)break}
 assert.equal(r.player.lap,1);assert.ok(r.player.bestLap>0);assert.equal(r.phase,'racing')
});

test('original Alder Park course is closed and can be raced end-to-end',()=>{
 const r=createRace(createCourse('alder'),{laps:1});
 assert.ok(r.route.total>2100&&r.route.total<2500);
 for(let i=0;i<120*110;i++){stepRace(r,aiInput(r,r.player),1/120);if(r.phase==='finished')break}
 assert.equal(r.phase,'finished');assert.equal(r.player.lap,1);assert.equal(r.player.penalty,0);
});

test('AI makes a clear straight-line pass choice, but rejects occupied lanes and bends',async()=>{
 const {choosePassLane}=await import('../src/race.js');
 const r=createRace(createCourse('oval'),{laps:1}),e=r.entrants[1],lead=r.entrants[2];r.entrants=[e,lead];
 Object.assign(e.bike,routePoint(r.route,60,0),{speed:39});
 Object.assign(lead.bike,routePoint(r.route,77,0),{speed:32});
 const lane=choosePassLane(r,e);assert.ok(Math.abs(lane)>1.8);
 for(const side of [-2.6,2.6]){
  const blocker={...r.player,bike:{...r.player.bike,...routePoint(r.route,66,side),speed:40}};r.entrants.push(blocker);
 }
 assert.equal(choosePassLane(r,e),null);
 r.entrants=[e,lead];Object.assign(e.bike,routePoint(r.route,382,0),{speed:39});Object.assign(lead.bike,routePoint(r.route,399,0),{speed:32});
 assert.equal(choosePassLane(r,e),null);
});

test('qualifying excludes the outlap, finishes two flying laps and determines race grid',async()=>{
 const {qualifyingGrid}=await import('../src/race.js');
 const r=createRace(createCourse('oval'),{mode:'qualifying'});
 for(let i=0;i<120*80&&!r.player.lap;i++)stepRace(r,aiInput(r,r.player),1/120);
 assert.equal(r.player.lap,1);assert.equal(r.player.bestLap,null);
 for(let i=0;i<120*160&&r.phase!=='finished';i++)stepRace(r,aiInput(r,r.player),1/120);
 assert.equal(r.phase,'finished');assert.equal(r.player.lap,3);assert.ok(r.player.bestLap>0);
 const order=qualifyingGrid(50,[51,49,60,55,50,48,null]);assert.deepEqual(order,[6,2,5,0,1,4,3,7]);
 const race=createRace(r.course,{gridOrder:order});
 assert.equal(race.player.gridS, race.entrants[5].gridS);
 assert.equal(race.player.lane,2.6);
 assert.equal(qualifyingGrid(null,[51,49,60,55,50,48,null]).at(-1),0);
 assert.deepEqual(qualifyingGrid(15.949999999,[15.95,15.95,15.95,15.95,15.95,15.95,15.95]),[1,2,3,4,5,6,7,0]);
 assert.throws(()=>createRace(r.course,{gridOrder:[1,2,3,4,5,6,7,7]}));
});
test('AI predicts braking distance for slower traffic rather than waiting for the close-following gap',()=>{
 const r=createRace(createCourse('alder')),e=r.entrants[1],p=r.player;
 r.entrants=[e];Object.assign(e.bike,routePoint(r.route,65,0),{speed:42});e.pathLane=0;
 const clear=aiInput(r,e);
 const b=e.bike;Object.assign(p.bike,{x:b.x+Math.sin(b.heading)*40,z:b.z+Math.cos(b.heading)*40,heading:b.heading,speed:2});
 r.entrants=[e,p];const blocked=aiInput(r,e);
 assert.ok(blocked.brake>clear.brake&&blocked.throttle<.1);
});
