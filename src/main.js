import './style.css';
import {stepOnCourse,recoverBike,recoveryClock,RECOVERY_DELAY} from './course-physics.js';
import { createBike, stepBike, FixedStepper, C, clamp } from './physics.js';
import { createCourse, roadAt, nearest } from './course.js';
import { createRenderer } from './render.js';
import {createRace,stepRace,standings,resetEntrant,makeRoute,qualifyingGrid,riders} from './race.js';
import {qualifyingTimes} from './qualifying-times.js';
import {riderSlideSpeed,recoveryRiseDuration} from './crash-dynamics.js';
import {remountFrame,REMOUNT_DURATION} from './remount.js';
import {readGamepad,keyboardSteer,steeringCommand} from './input.js';
import {createAudio} from './audio.js';
const $=id=>document.getElementById(id);
const audio=createAudio();$('audio').onclick=()=>{$('audio').textContent=audio.toggle()?'SOUND ON':'SOUND OFF'};
const render=createRenderer($('scene')),stepper=new FixedStepper(120,.5), keys=new Set();
let keySteer=0;
let course=createCourse('alder'),bike=createBike(course.spawn),running=false,auto=true,shift=0,zero=null,stop=null,brakeStart=null,launchStart=null,brakingTest=false,clock=performance.now();
let recoveryElapsed=0,recoveryRequested=false;
let weekend=null,padIndex=null,padState=readGamepad(null);
let lastSpeed=0,lastHud=0,race=null,mode='practice',bestRecorded=null,sessionStarted=false,lastStandings='';
try{const pref=localStorage.getItem('lean-quality');if(['performance','balanced','quality'].includes(pref))$('quality').value=pref}catch{}
render.setQuality($('quality').value);$('quality').onchange=()=>{render.setQuality($('quality').value);try{localStorage.setItem('lean-quality',$('quality').value)}catch{}};
function formatTime(seconds){if(seconds===null||!Number.isFinite(seconds))return '—';const ms=Math.round(seconds*1000),m=Math.floor(ms/60000),s=(ms%60000/1000).toFixed(3).padStart(6,'0');return m+':'+s}
function getRecord(){try{const n=Number(localStorage.getItem('lean-v12-best-'+course.id));return n>0?n:null}catch{return null}}
function reset(forceRestart=false,fromTick=false){
 if(!forceRestart&&!fromTick&&running&&bike.crashed){recoveryRequested=true;return true;}
 if(!forceRestart&&race&&race.phase==='racing'){
  if(!resetEntrant(race,race.player))return false;
 }else if(!forceRestart&&race){return false}
 else if(!forceRestart&&running&&(bike.crashed||nearest(course,bike.x,bike.z).distance>course.width/2+2)){
  if(!recoverBike(course,bike))return false;
 }else{
  bike=createBike(course.spawn);zero=stop=brakeStart=launchStart=null;brakingTest=false;lastSpeed=0;
 }
 recoveryElapsed=0;recoveryRequested=false;if(!fromTick)stepper.acc=0;keys.clear();keySteer=0;shift=0;render.update(bike,0,true);hud();return true;
}
function setCourse(id){race=null;render.setOpponents([]);course=createCourse(id);render.setCourse(course);$('courseName').textContent=course.name;$('courseDescription').textContent=course.description;reset(true)}
function updateRecovery(dt){
 recoveryElapsed=recoveryClock(bike,recoveryElapsed,dt);
 if(!bike.crashed){recoveryRequested=false;return;}
 if(bike.speed>=.5||riderSlideSpeed(bike)>=.5||bike.slideTime<(bike.crashKind==='high-side'?1.12:.55))return;
 if(bike.remount>0||recoveryRequested||recoveryElapsed>=RECOVERY_DELAY){
  if(!bike.recoveryRise)bike.recoveryRise=recoveryRiseDuration(bike);
  const rate=bike.remount<.65?.65/bike.recoveryRise:1;
  bike.remount=Math.min(REMOUNT_DURATION,(bike.remount??0)+dt*rate);
  if(bike.remount>=REMOUNT_DURATION)reset(false,true);
 }
}
function menu(){running=false;keys.clear();keySteer=0;shift=0;$('menuTitle').textContent=sessionStarted?'Session paused.':'Race the line.';$('resume').hidden=!sessionStarted||race?.phase==='finished';$('results').classList.add('hidden');$('countdown').hidden=true;$('start').classList.remove('hidden')}
function menuPreview(){const draft=createCourse($('layout').value),route=makeRoute(draft),c=$('previewMap'),ctx=c.getContext('2d');
 const w=c.width,h=c.height,xs=draft.pts.map(p=>p.x),zs=draft.pts.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),scale=Math.min((w-45)/Math.max(1,maxX-minX),(h-45)/Math.max(1,maxZ-minZ));
 const x=v=>w/2+(v-(minX+maxX)/2)*scale,y=v=>h/2-(v-(minZ+maxZ)/2)*scale;ctx.clearRect(0,0,w,h);ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();draft.pts.forEach((p,i)=>i?ctx.lineTo(x(p.x),y(p.z)):ctx.moveTo(x(p.x),y(p.z)));ctx.strokeStyle='#526062';ctx.lineWidth=11;ctx.stroke();ctx.strokeStyle='#b8c7c6';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(x(draft.pts[0].x),y(draft.pts[0].z),5,0,Math.PI*2);ctx.fillStyle='#c6eb56';ctx.fill();
 $('previewName').textContent=draft.name;$('previewLength').textContent=(route.total/1000).toFixed(2)+' km';$('previewWidth').textContent=draft.width+' m';$('previewElevation').textContent=(Math.max(...draft.profile.map(p=>p.height))-Math.min(...draft.profile.map(p=>p.height))).toFixed(0)+' m';$('previewType').textContent=draft.closed?'Closed circuit':'Test straight';let lap=null;try{lap=Number(localStorage.getItem('lean-v12-best-'+draft.id))}catch{}$('previewBest').textContent=lap>0?formatTime(lap):'—';}
 $('layout').onchange=menuPreview;
 $('mode').onchange=()=>{const isRace=['race','qualifying'].includes($('mode').value);const isPractice=$('mode').value==='practice';$('difficulty').hidden=$('difficultyLabel').hidden=!isRace;for(const opt of $('layout').options)opt.disabled=!isPractice&&opt.value==='straight';if(!isPractice&&$('layout').value==='straight')$('layout').value='oval';$('laps').hidden=$('lapsLabel').hidden=!isRace;menuPreview()};
$('resultsMenu').onclick=menu;
$('startRace').onclick=()=>{
 if(!weekend?.grid)return;
 mode='race';document.querySelector('main').dataset.session=mode;$('sessionHeading').textContent='QUICK RACE';
 recoveryElapsed=0;recoveryRequested=false;race=createRace(course,{mode,laps:weekend.laps,difficulty:weekend.difficulty,gridOrder:weekend.grid});bike=race.player.bike;lastStandings='';stepper.acc=0;keys.clear();keySteer=0;shift=0;
 render.setOpponents(race.entrants.slice(1));render.update(bike,0,true);$('results').classList.add('hidden');$('startRace').hidden=true;$('qualifyingResults').hidden=true;running=true;hud();$('scene').focus();
};
$('resume').onclick=()=>{running=true;keys.clear();keySteer=0;$('start').classList.add('hidden');$('scene').focus()};
$('begin').onclick=()=>{audio.start();mode=$('mode').value;weekend=mode==='qualifying'?{laps:Number($('laps').value),difficulty:$('difficulty').value,grid:null}:null;$('startRace').hidden=true;$('qualifyingResults').hidden=true;document.querySelector('main').dataset.session=mode;$('sessionHeading').textContent=mode==='race'?'QUICK RACE':mode==='time'?'TIME TRIAL':mode==='qualifying'?'QUALIFYING':'TEST SESSION';$('metricsPanel').hidden=mode!=='practice'||$('layout').value==='alder';$('telemetry').textContent=$('metricsPanel').hidden?'DATA OFF':'DATA ON';lastStandings='';setCourse($('layout').value);if(mode!=='practice'){race=createRace(course,{mode,laps:Number($('laps').value),difficulty:$('difficulty').value});bike=race.player.bike;bestRecorded=getRecord();render.setOpponents(race.entrants.slice(1));render.update(bike,0,true)}$('raceHud').hidden=!race;$('start').classList.add('hidden');$('results').classList.add('hidden');running=true;sessionStarted=true;hud();$('scene').focus()};
$('telemetry').onclick=()=>{$('metricsPanel').hidden=!$('metricsPanel').hidden;$('telemetry').textContent=$('metricsPanel').hidden?'DATA OFF':'DATA ON'};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('app').requestFullscreen()}catch{}};document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'EXIT FULLSCREEN':'FULLSCREEN';render.engine.resize()});
$('menu').onclick=menu;$('reset').onclick=()=>reset();$('auto').onclick=()=>{auto=!auto;$('auto').textContent=auto?'AUTO':'MANUAL';$('trans').textContent=auto?'AUTO':'MANUAL'};
$('camera').onclick=()=>{const mode=render.toggleCamera();$('camera').textContent=mode;render.update(bike,0,true)};
const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyQ','KeyE','KeyC','KeyT','KeyR','Escape']);
window.addEventListener('keydown',e=>{if(!running&&e.code!=='Escape')return;if(handled.has(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='KeyQ'&&!auto)shift=-1;if(e.code==='KeyE'&&!auto)shift=1;if(e.code==='KeyR')reset();if(e.code==='KeyC')$('camera').click();if(e.code==='KeyT')$('telemetry').click();if(e.code==='Escape')menu()});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(running)menu()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)menu()});
const down=(...ks)=>ks.some(k=>keys.has(k));
function pollGamepad(){
 let p;try{p=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard')}catch{}
 const same=p?.index===padIndex;
 const next=readGamepad(p,same?padState.buttons:[]);
 if(padIndex!==null&&!same&&running)menu();
 padIndex=p?.index??null;padState=next;
 for(const action of same?next.actions:[]){
  if(action==='pause'){if(running)menu();else if(!$('start').classList.contains('hidden')&&!$('resume').hidden)$('resume').click();continue}
  if(!running)continue;
  if(action==='up'&&!auto)shift=1;
  if(action==='down'&&!auto)shift=-1;
  if(action==='reset')reset();
  if(action==='camera')$('camera').click();
  if(action==='auto')$('auto').click();
 }
}
function getInput(dt){
 keySteer=keyboardSteer(keySteer,+down('KeyD','ArrowRight')-+down('KeyA','ArrowLeft'),bike.speed,dt);
 return {throttle:Math.max(+down('KeyW','ArrowUp'),padState.throttle),brake:Math.max(+down('KeyS','ArrowDown'),padState.brake),rearBrake:Math.max(+down('Space'),padState.rearBrake),steer:steeringCommand(keySteer,padState.steer),automatic:auto,shift};
}
function tick(dt){
 const input=getInput(dt);const before=bike.speed;
 if(race){
   stepRace(race,input,dt);shift=0;updateRecovery(dt);
   if(mode==='time'&&race.player.bestLap!==null&&(bestRecorded===null||race.player.bestLap<bestRecorded)){bestRecorded=race.player.bestLap;try{localStorage.setItem('lean-v12-best-'+course.id,String(bestRecorded))}catch{}}
   if(race.phase==='finished'){running=false;
    if(mode==='qualifying'){
     const aiTimes=qualifyingTimes[course.id][weekend.difficulty],times=[race.player.bestLap,...aiTimes];
     weekend.grid=qualifyingGrid(race.player.bestLap,aiTimes);
     $('qualifyingResults').replaceChildren(...weekend.grid.map((id,i)=>{
      const row=document.createElement('div');row.className='rank-row'+(id===0?' player':'');
      const name=document.createElement('span');name.textContent=(i+1)+'  '+riders[id].name;const time=document.createElement('span');time.textContent=formatTime(times[id]);row.append(name,time);return row;
     }));$('qualifyingResults').hidden=false;
     const p=weekend.grid.indexOf(0)+1;$('resultText').textContent='Grid P'+p+' / 8 · '+(race.player.bestLap===null?'No valid timed lap':('Best flying lap '+formatTime(race.player.bestLap)));
     $('startRace').hidden=false;$('results').classList.remove('hidden');return;
    }
    const pos=standings(race).findIndex(e=>e.id===0)+1;$('resultText').textContent='Position '+pos+' / '+race.entrants.length+' · Time '+formatTime(race.player.finish)+' · Best lap '+formatTime(race.player.bestLap)+' · Penalties +'+race.player.penalty.toFixed(0)+'s';$('results').classList.remove('hidden')}
   return;
 }
 if(launchStart===null&&input.throttle>.05&&before<.1)launchStart=bike.elapsed;
 stepOnCourse(bike,input,dt,course);shift=0;updateRecovery(dt);
 if(zero===null&&before<100/3.6&&bike.speed>=100/3.6)zero=bike.elapsed-(launchStart??0);
 if(input.brake>.5&&before>=100/3.6&&bike.speed<100/3.6){brakeStart=bike.distance;brakingTest=true}
 if(brakingTest&&input.brake<.5){brakingTest=false;brakeStart=null}
 if(brakingTest&&bike.speed<.15){stop=bike.distance-brakeStart;brakingTest=false}
 lastSpeed=bike.speed;
}
function map(){
 const c=$('map'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);
 const xs=course.pts.map(p=>p.x),zs=course.pts.map(p=>p.z),minX=Math.min(...xs)-30,maxX=Math.max(...xs)+30,minZ=Math.min(...zs)-30,maxZ=Math.max(...zs)+30;
 const scale=Math.min((w-16)/(maxX-minX),(h-16)/(maxZ-minZ));const X=x=>w/2+(x-(minX+maxX)/2)*scale,Z=z=>h/2-(z-(minZ+maxZ)/2)*scale;
 ctx.beginPath();course.pts.forEach((p,i)=>i?ctx.lineTo(X(p.x),Z(p.z)):ctx.moveTo(X(p.x),Z(p.z)));ctx.strokeStyle='#858e90';ctx.lineWidth=4;ctx.lineJoin='round';ctx.stroke();
 const start=course.pts[0],heading=course.segments[0].heading;ctx.save();ctx.translate(X(start.x),Z(start.z));ctx.rotate(heading);ctx.strokeStyle='#f4f6f5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(6,0);ctx.stroke();ctx.restore();
 if(race)for(const e of race.entrants.slice(1)){if(e.finish!==null)continue;ctx.beginPath();ctx.arc(clamp(X(e.bike.x),5,w-5),clamp(Z(e.bike.z),5,h-5),3,0,Math.PI*2);ctx.fillStyle=e.color;ctx.fill()}
 ctx.save();ctx.translate(clamp(X(bike.x),5,w-5),clamp(Z(bike.z),5,h-5));ctx.rotate(bike.heading);ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-4,4);ctx.lineTo(4,4);ctx.closePath();ctx.fillStyle='#c6eb56';ctx.fill();ctx.restore();
}
function hud(){
 const b=bike;$('tyreTemp').textContent=Math.round(b.frontTemp)+' / '+Math.round(b.rearTemp)+' °C';$('tyreLife').textContent=Math.round(100*(1-b.frontWear))+' / '+Math.round(100*(1-b.rearWear))+'%';$('fuel').textContent=b.fuel.toFixed(1)+' kg';$('tyreTemp').style.color=b.frontTemp<65||b.rearTemp<65?'#a7d5ff':Math.max(b.frontTemp,b.rearTemp)>106?'#ff9b78':'#c6eb56';$('speed').textContent=String(Math.round(b.speed*3.6)).padStart(3,'0');$('gear').textContent=b.gear;$('rpmText').textContent=Math.round(b.rpm).toLocaleString('en-US')+' RPM';$('rpmBar').style.width=clamp(b.rpm/C.redline*100,0,100)+'%';$('rpmBar').style.background=b.rpm>16000?'#f36b53':'#c6eb56';
 $('lean').textContent=(b.lean*180/Math.PI).toFixed(1)+'°';$('long').textContent=(b.accel/C.gravity).toFixed(2);$('lat').textContent=(b.latAccel/C.gravity).toFixed(2);$('grip').textContent=Math.round(b.grip*100)+'%';$('gripBar').style.width=Math.min(100,b.grip*100)+'%';$('gripBar').style.background=b.grip>1?'#f36b53':'#c6eb56';
 $('travel').textContent=Math.round(b.frontTravel*1000)+' / '+Math.round(b.rearTravel*1000)+' mm';$('verticalG').textContent=b.verticalG.toFixed(2)+' g';$('grade').textContent=(Math.tan(b.grade)*100).toFixed(1)+'%';$('load').textContent=Math.round(b.frontLoad*100)+'%';$('frontGrip').textContent=Math.round(b.frontGrip*100)+'%';$('rearGrip').textContent=Math.round(b.rearGrip*100)+'%';$('slipAngle').textContent=(b.frontSlipAngle*180/Math.PI).toFixed(1)+' / '+(b.rearSlipAngle*180/Math.PI).toFixed(1)+'°';$('aids').textContent=[b.tc>.03?'TC':'',b.abs>.03?'ABS':''].filter(Boolean).join(' / ')||'—';$('scene').dataset.crashed=String(b.crashed);$('distance').textContent=Math.round(b.distance)+' m';$('surface').textContent=b.surface.toUpperCase();$('surface').style.color=b.surface==='asphalt'?'#c6eb56':'#ffd589';$('throttle').style.width=b.throttle*100+'%';$('brake').style.width=Math.max(b.brake,b.rearBrake)*100+'%';$('zero').textContent=zero===null?'—':zero.toFixed(2)+' s';$('stop').textContent=stop===null?'—':stop.toFixed(1)+' m';$('fps').textContent=Math.round(render.engine.getFps())+' FPS';
 if(race){
  const rank=standings(race), pos=rank.findIndex(e=>e.id===0)+1;
  $('racePosition').textContent=mode==='race'?'P'+String(pos).padStart(2,'0')+' / '+rank.length:mode==='qualifying'?'QUALIFYING':'TIME TRIAL';
  $('lapDisplay').textContent=mode==='qualifying'?(race.player.lap===0?'OUT LAP':'FLYING LAP '+Math.min(race.player.lap,2)+' / 2'):'LAP '+Math.min(race.player.lap+1,mode==='race'?race.laps:999)+(mode==='race'?' / '+race.laps:'');
  $('lapTime').textContent='CURRENT  '+formatTime(race.elapsed-race.player.lapStart);
  $('bestLap').textContent='BEST  '+formatTime(mode==='time'?bestRecorded:race.player.bestLap);
  $('penalty').textContent=mode==='qualifying'?(race.player.valid?'LAP VALID':'LAP INVALID'):'PENALTY  +'+race.player.penalty.toFixed(0)+'s';
  const standingsKey=mode==='race'?rank.map(e=>[e.id,e.lap,e.finish!==null].join(':')).join('|'):'';if(standingsKey!==lastStandings){lastStandings=standingsKey;$('standings').replaceChildren(...(mode==='race'?rank.map((e,i)=>{const row=document.createElement('div');row.className='rank-row'+(e.id===0?' player':'');const name=document.createElement('span');name.textContent=(i+1)+'  '+e.name;const l=document.createElement('span');l.textContent=e.finish!==null?'FIN':('L'+(e.lap+1));row.append(name,l);return row}):[]));}
  $('countdown').hidden=!running||race.phase!=='grid';$('countdown').textContent=Math.ceil(race.countdown);
 }
 $('reset').textContent=b.crashed?'RECOVER':'RESET';const off=nearest(course,b.x,b.z).distance>course.width/2+5;const grip=Math.abs(b.lean)>.35&&Math.max(b.frontGrip,b.rearGrip)>1.07;$('notice').textContent=b.crashed?(b.speed>=.5||riderSlideSpeed(b)>=.5?b.crashKind.toUpperCase()+' · Slowing down':b.remount>=REMOUNT_DURATION?'WAITING FOR CLEAR TRACK':b.remount>0?remountFrame(b.remount,b.crashSide).phase.toUpperCase():b.crashKind.toUpperCase()+' · Recovery in '+Math.ceil(RECOVERY_DELAY-recoveryElapsed)+'s · R now'):off?'OFF COURSE · Reduced grip. Press R to reset.':grip?'TRACTION LIMIT · Ease throttle, brake or lean.':'';$('notice').style.display=running&&(off||grip||b.crashed)?'block':'none';map();
}
setCourse('alder');menuPreview();
render.engine.runRenderLoop(()=>{const now=performance.now(),frame=(now-clock)/1000,dt=Math.min(.25,frame);clock=now;
 pollGamepad();if(running)stepper.advance(frame,tick);
 render.update(bike,dt);audio.update(bike,running,race?.entrants.slice(1)??[]);$('scene').dataset.simDroppedTime=stepper.droppedTime.toFixed(2);$('scene').dataset.audio=audio.status;$('scene').dataset.flyby=String(audio.sampleReady);$('scene').dataset.audioLayers=String(audio.layers);
 if(now-lastHud>85){hud();lastHud=now}
});
