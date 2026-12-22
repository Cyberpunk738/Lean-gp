// Reproducible CPU microbenchmark only; not a browser GPU frame-rate benchmark.
import {performance} from 'node:perf_hooks';
import {createCourse,nearest,nearestBrute} from '../src/course.js';
const c=createCourse('alder');let seed=9821;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const points=Array.from({length:100000},()=>{const p=c.pts[Math.floor(rand()*c.pts.length)];return [p.x+(rand()-.5)*24,p.z+(rand()-.5)*24]});
const measure=fn=>{const start=performance.now();let sum=0;for(const [x,z] of points)sum+=fn(c,x,z).along;return {ms:performance.now()-start,sum}};
measure(nearest);measure(nearestBrute);
const base=[],indexed=[];for(let i=0;i<5;i++){let a=measure(nearestBrute),b=measure(nearest);if(a.sum!==b.sum)throw Error('nearest query mismatch');base.push(a.ms);indexed.push(b.ms);}
const median=a=>a.sort((a,b)=>a-b)[2],old=median(base),now=median(indexed);
console.log(JSON.stringify({queries:points.length,exhaustiveMs:+old.toFixed(2),indexedMs:+now.toFixed(2),speedup:+(old/now).toFixed(2)}));

// A larger CPU benchmark with eight riders and deterministic inputs.
const {createRace,stepRace,aiInput}=await import('../src/race.js');
function raceRun(withIndex){
 const course=createCourse('alder');if(!withIndex)course.spatialIndex=null;
 const race=createRace(course,{mode:'race',laps:3}),start=performance.now();
 for(let i=0;i<120*35;i++)stepRace(race,aiInput(race,race.player),1/120);
 return {ms:performance.now()-start,final:race.entrants.map(e=>[e.bike.x,e.bike.z,e.bike.speed,e.progress,e.penalty])};
}
raceRun(false);raceRun(true);const slow=raceRun(false),fast=raceRun(true);
if(JSON.stringify(slow.final)!==JSON.stringify(fast.final))throw Error('Race state mismatch');
console.log(JSON.stringify({riders:8,simulationSeconds:35,exhaustiveMs:+slow.ms.toFixed(2),indexedMs:+fast.ms.toFixed(2),speedup:+(slow.ms/fast.ms).toFixed(2),identicalFinalState:true}));
