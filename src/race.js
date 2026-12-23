import { C, clamp, createBike, stepBike } from './physics.js';
import {recoverBike,stepOnCourse} from './course-physics.js';
import { nearest, roadAt } from './course.js';
export const riders=[
 {name:'PLAYER',number:7,team:'Vortex',color:'#c93132'},
 {name:'L. Vega',number:18,team:'Astra',color:'#4277cc'},
 {name:'N. Sato',number:32,team:'Vector',color:'#86ba34'},
 {name:'M. Vale',number:42,team:'Helix',color:'#dc883c'},
 {name:'R. Silva',number:21,team:'Vortex',color:'#c93132'},
 {name:'D. Reyes',number:12,team:'Astra',color:'#4277cc'},
 {name:'I. Okoro',number:54,team:'Vector',color:'#86ba34'},
 {name:'A. Moreau',number:25,team:'Helix',color:'#dc883c'}
];
export const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
export function makeRoute(course){
 const segments=[];let total=0;
 for(let i=1;i<course.pts.length;i++){const a=course.pts[i-1],b=course.pts[i];const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<1e-6)continue;segments.push({a,b,len,s:total,heading:Math.atan2(b.x-a.x,b.z-a.z)});total+=len}
 return {segments,total,course};
}
export function routePoint(route,s,lane=0){
 s=((s%route.total)+route.total)%route.total;let lo=0,hi=route.segments.length-1;
 while(lo<hi){const mid=(lo+hi+1)>>1;if(route.segments[mid].s<=s)lo=mid;else hi=mid-1}
 const seg=route.segments[lo],t=(s-seg.s)/seg.len;
 const x=seg.a.x+(seg.b.x-seg.a.x)*t+lane*Math.cos(seg.heading),z=seg.a.z+(seg.b.z-seg.a.z)*t-lane*Math.sin(seg.heading);return {x,z,heading:seg.heading};
}
function createEntrant(course,route,id,gridIndex,kind){
 const gridS=gridIndex<0?0:30+Math.floor((7-gridIndex)/2)*8, lane=gridIndex<0?0:(gridIndex%2===0?-1:1)*2.6;
 const spawn=routePoint(route,gridS,lane);
 const bike=createBike(spawn);const near=nearest(course,bike.x,bike.z);
 return {...riders[id],id,bike,kind,gridS,lane,progress:near.along,lastAlong:near.along,lap:0,nextGate:1,lapStart:0,bestLap:null,lastLap:null,finish:null,penalty:0,offTime:0,valid:true,contactCooldown:0,passLane:null,passTime:0,pathLane:lane*.65};
}
export const DEFAULT_GRID=[1,2,3,4,5,6,7,0];
export function qualifyingGrid(playerTime,aiTimes){
 if(aiTimes.length!==7)throw Error('Expected seven AI times');
 const times=[playerTime,...aiTimes],valid=t=>Number.isFinite(t)&&t>0?Math.round(t*1000):Infinity;
 return times.map((_,id)=>id).sort((a,b)=>valid(times[a])-valid(times[b])||((a===0)-(b===0))||a-b);
}
export function createRace(course,{mode='race',laps=3,difficulty='normal',gridOrder=DEFAULT_GRID}={}){
 if(!course.closed)throw Error('Race modes require a closed course');
 if(mode==='race'&&(gridOrder.length!==8||new Set(gridOrder).size!==8||gridOrder.some(id=>!Number.isInteger(id)||id<0||id>7)))throw Error('Invalid starting grid');
 const route=makeRoute(course),player=createEntrant(course,route,0,mode==='race'?gridOrder.indexOf(0):-1,'player');
 const opponents=mode==='race'?Array.from({length:7},(_,i)=>createEntrant(course,route,i+1,gridOrder.indexOf(i+1),'ai')):[];
 if(mode==='qualifying')laps=3;
 return {course,route,mode,laps,difficulty,entrants:[player,...opponents],player,elapsed:0,countdown:3.2,phase:'grid',contact:0};
}
// Straight-line overtaking plans use track-relative positions rather than
// raw Euclidean distance, and reject both closing rear traffic and tight bends.
export function choosePassLane(race,e){
 const {bike:b}=e,n=nearest(race.course,b.x,b.z),route=race.route,half=race.course.width/2;
 if(b.speed<12||n.distance>half-1)return null;
 const reach=Math.max(90,b.speed*3.5+35);
 for(let d=5;d<reach;d+=15)if(Math.abs(wrapAngle(routePoint(route,n.along+d+15).heading-routePoint(route,n.along+d).heading))/15>.006)return null;
 const traffic=race.entrants.filter(o=>o!==e&&o.finish===null).map(o=>{
  const p=nearest(race.course,o.bike.x,o.bike.z);
  let ds=p.along-n.along;if(ds>route.total/2)ds-=route.total;if(ds<-route.total/2)ds+=route.total;
  return {ds,lane:p.lateral,speed:o.bike.speed};
 });
 const lead=traffic.filter(t=>t.ds>2&&t.ds<Math.max(12,b.speed*.85)&&Math.abs(t.lane-n.lateral)<1.65&&b.speed-t.speed>1.1).sort((a,b)=>a.ds-b.ds)[0];
 if(!lead)return null;
 const candidates=[-2.6,2.6,0].filter(l=>Math.abs(l)<=half-2&&Math.abs(l-lead.lane)>1.8&&Math.abs(l-n.lateral)>1.2);
 const safe=candidates.filter(l=>!traffic.some(t=>Math.abs(t.lane-l)<1.55&&t.ds>-Math.max(6,(t.speed-b.speed)*1.8)&&t.ds<Math.max(14,b.speed*.9)));
 return safe.sort((a,b)=>Math.abs(a-n.lateral)-Math.abs(b-n.lateral))[0]??null;
}
export function aiInput(race,e){
 const {bike:b}=e,{route}=race;
 const n=nearest(race.course,b.x,b.z),speed=b.speed;
 const look=clamp(7+speed*.48,8,36);
 // Lookahead heading and lane target; same physics controller as the player.
 const target=routePoint(route,n.along+look,e.pathLane??e.lane*.65);
 const err=wrapAngle(Math.atan2(target.x-b.x,target.z-b.z)-b.heading);
 const curv=2*Math.sin(err)/Math.max(4,Math.hypot(target.x-b.x,target.z-b.z));
 const lean=Math.atan(speed*speed*curv/C.gravity);
 const steer=clamp(speed<9?err*2.3:lean/C.maxLean,-.96,.96);
 const factor=race.difficulty==='easy'?.78:race.difficulty==='hard'?1.08:.94;
 let desired=(56+e.id*.45)*factor;
 const here=routePoint(route,n.along);
 for(let d=10;d<=120;d+=10){
   const p0=routePoint(route,n.along+d-5),p1=routePoint(route,n.along+d+5);
   const k=Math.abs(wrapAngle(p1.heading-p0.heading))/10;
   const limit=k>.0001?Math.sqrt(9.7*factor/Math.max(k,.0001)):desired;
   desired=Math.min(desired,Math.sqrt(limit*limit+2*5.5*Math.max(0,d-8)));
 }
 if(n.distance>race.course.width/2-1)desired=Math.min(desired,15);
 if(Math.abs(err)>.5)desired=Math.min(desired,18);
 // Approaching riders in the same line: slow rather than pass through.
 for(const other of race.entrants){
   if(other===e||other.finish!==null)continue;
   const dx=other.bike.x-b.x,dz=other.bike.z-b.z;
   const forward=dx*Math.sin(b.heading)+dz*Math.cos(b.heading);
   const side=dx*Math.cos(b.heading)-dz*Math.sin(b.heading);
   const closing=Math.max(0,speed-other.bike.speed);
   const followingGap=5+speed*.40;
   const brakingGap=followingGap+closing*closing/(2*6.5);
   if(forward>0&&forward<brakingGap&&Math.abs(side)<1.8){
    desired=Math.min(desired,Math.sqrt(other.bike.speed**2+2*6.5*Math.max(0,forward-followingGap)));
    if(forward<followingGap)desired=Math.min(desired,Math.max(0,other.bike.speed-1.5));
   }
 }
 const diff=desired-speed;
 return {automatic:true,steer,throttle:clamp(diff/9,0,1),brake:clamp(-diff/8,0,1)};
}
export function updateProgress(r,e,dt){
 const {bike:b}=e,n=nearest(r.course,b.x,b.z),len=r.route.total;
 let delta=n.along-e.lastAlong;
 if(delta>len/2)delta-=len;if(delta<-len/2)delta+=len;
 const prevAlong=e.lastAlong;e.lastAlong=n.along;
 const onTrack=n.distance<=r.course.width/2+1;
 // Reject discontinuities/teleports: credit only nearby forward motion.
 if(Math.abs(delta)<=Math.max(4,b.speed*dt*2+1)){
   e.progress+=delta;
   const gate=len*e.nextGate/4;
   const local=((n.along%len)+len)%len;
   if(onTrack&&delta>0&&e.nextGate<4&&prevAlong<gate&&local>=gate){e.nextGate++}
   if(delta>0&&prevAlong>len*.85&&local<len*.10&&e.nextGate===4&&onTrack){
     e.lap++;e.nextGate=1;const lapTime=r.elapsed-e.lapStart;e.lastLap=lapTime;if(e.valid&&(r.mode!=='qualifying'||e.lap>1))e.bestLap=e.bestLap===null?lapTime:Math.min(e.bestLap,lapTime);e.valid=true;e.lapStart=r.elapsed;
     if(e.lap>=r.laps&&(r.mode==='race'||r.mode==='qualifying'))e.finish=r.elapsed+e.penalty;
   }
 }
 if(!onTrack){e.offTime+=dt;if(e.offTime>1.4){e.penalty+=1;e.offTime=0;e.valid=false}}else e.offTime=0;
}
export function resetEntrant(r,e){
 if(e.bike.crashed&&e.kind==='player'){
  if(!recoverBike(r.course,e.bike,r.entrants.filter(o=>o!==e&&o.finish===null).map(o=>o.bike)))return false;
  e.lastAlong=nearest(r.course,e.bike.x,e.bike.z).along;e.passLane=null;e.passTime=0;e.pathLane=e.lane*.65;e.penalty+=3;e.valid=false;e.offTime=0;return true;
 }
 const n=nearest(r.course,e.bike.x,e.bike.z);
 const p=routePoint(r.route,n.along);const condition=Object.fromEntries(['fuel','frontTemp','rearTemp','frontWear','rearWear'].map(k=>[k,e.bike[k]]));Object.assign(e.bike,createBike(p),condition);e.lastAlong=n.along;e.passLane=null;e.passTime=0;e.pathLane=e.lane*.65;e.penalty+=3;e.valid=false;e.offTime=0;return true;
}
export function standings(r){return [...r.entrants].sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:b.lap-a.lap||b.progress-a.progress)}
export function stepRace(r,input,dt){
 if(r.phase==='finished')return;
 if(r.phase==='grid'){r.countdown-=dt;if(r.countdown<=0){r.phase='racing';r.countdown=0}return}
 r.elapsed+=dt;
 for(const e of r.entrants){
   if(e.finish!==null)continue;
   e.contactCooldown=Math.max(0,e.contactCooldown-dt);
   if(e.kind==='ai'){
    e.passTime=Math.max(0,e.passTime-dt);
    if(e.passTime===0){
     const lane=choosePassLane(r,e);e.passLane=lane;e.passTime=lane===null?.25:1.8;
    }
    e.pathLane+=( (e.passLane??e.lane*.65)-e.pathLane)*(1-Math.exp(-2.1*dt));
   }
   const cmd=e.kind==='player'?input:aiInput(r,e);
   stepOnCourse(e.bike,cmd,dt,r.course);
   if(e.bike.crashed){e.valid=false;if(e.kind==='ai'&&e.bike.speed<1&&e.bike.slideTime>2.5){resetEntrant(r,e);continue}}
   updateProgress(r,e,dt);
 }
 // Simple soft contact envelope (not a rigid-body crash simulation).
 for(let i=0;i<r.entrants.length;i++)for(let j=i+1;j<r.entrants.length;j++){
   const a=r.entrants[i],b=r.entrants[j];if(a.finish!==null||b.finish!==null)continue;
   const dx=b.bike.x-a.bike.x,dz=b.bike.z-a.bike.z,d=Math.hypot(dx,dz);
   if(d>0.01&&d<.85){const shift=(.85-d)*.5;for(const [e,sign] of [[a,-1],[b,1]]){e.bike.x+=sign*dx/d*shift;e.bike.z+=sign*dz/d*shift;if(!e.contactCooldown){e.bike.speed*=.84;e.contactCooldown=.5;if(e.id===0)r.contact++}}}
 }
 if(r.player.finish!==null){r.phase='finished'}
}
