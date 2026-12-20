import './style.css';
import { createBike, stepBike, FixedStepper, C, clamp } from './physics.js';
import { createCourse, surfaceAt, nearest } from './course.js';
import { createRenderer } from './render.js';
const $=id=>document.getElementById(id);
const render=createRenderer($('scene')),stepper=new FixedStepper(), keys=new Set();
let course=createCourse('straight'),bike=createBike(course.spawn),running=false,auto=true,shift=0,zero=null,stop=null,brakeStart=null,launchStart=null,brakingTest=false,clock=performance.now();
let lastSpeed=0,lastHud=0;
function reset(){bike=createBike(course.spawn);stepper.acc=0;keys.clear();shift=0;zero=stop=brakeStart=launchStart=null;brakingTest=false;lastSpeed=0;render.update(bike,0,true);hud()}
function setCourse(id){course=createCourse(id);render.setCourse(course);$('courseName').textContent=course.name;$('courseDescription').textContent=course.description;reset()}
function menu(){running=false;keys.clear();$('start').classList.remove('hidden')}
$('begin').onclick=()=>{setCourse($('layout').value);$('start').classList.add('hidden');running=true;$('scene').focus()};
$('menu').onclick=menu;$('reset').onclick=reset;$('auto').onclick=()=>{auto=!auto;$('auto').textContent=auto?'AUTO':'MANUAL';$('trans').textContent=auto?'AUTO':'MANUAL'};
$('camera').onclick=()=>{const mode=render.toggleCamera();$('camera').textContent=mode;render.update(bike,0,true)};
const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyQ','KeyE','KeyC','KeyR','Escape']);
window.addEventListener('keydown',e=>{if(!running&&e.code!=='Escape')return;if(handled.has(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='KeyQ'&&!auto)shift=-1;if(e.code==='KeyE'&&!auto)shift=1;if(e.code==='KeyR')reset();if(e.code==='KeyC')$('camera').click();if(e.code==='Escape')menu()});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(running)menu()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)menu()});
const down=(...ks)=>ks.some(k=>keys.has(k));
function getInput(){
 const p=navigator.getGamepads?.()?.find(p=>p?.connected);
 const axis=p?.axes[0]||0;
 return {throttle:Math.max(+down('KeyW','ArrowUp'),p?.buttons[7]?.value||0),brake:Math.max(+down('KeyS','ArrowDown'),p?.buttons[6]?.value||0),rearBrake:+down('Space'),steer:clamp(+down('KeyD','ArrowRight')-+down('KeyA','ArrowLeft')+(Math.abs(axis)>.12?axis:0),-1,1),automatic:auto,shift};
}
function tick(dt){
 const input=getInput();const before=bike.speed;
 if(launchStart===null&&input.throttle>.05&&before<.1)launchStart=bike.elapsed;
 stepBike(bike,input,dt,surfaceAt(course,bike.x,bike.z));shift=0;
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
 ctx.save();ctx.translate(clamp(X(bike.x),5,w-5),clamp(Z(bike.z),5,h-5));ctx.rotate(bike.heading);ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-4,4);ctx.lineTo(4,4);ctx.closePath();ctx.fillStyle='#c6eb56';ctx.fill();ctx.restore();
}
function hud(){
 const b=bike;$('speed').textContent=String(Math.round(b.speed*3.6)).padStart(3,'0');$('gear').textContent=b.gear;$('rpmText').textContent=Math.round(b.rpm).toLocaleString('en-US')+' RPM';$('rpmBar').style.width=clamp(b.rpm/C.redline*100,0,100)+'%';$('rpmBar').style.background=b.rpm>16000?'#f36b53':'#c6eb56';
 $('lean').textContent=(b.lean*180/Math.PI).toFixed(1)+'°';$('long').textContent=(b.accel/C.gravity).toFixed(2);$('lat').textContent=(b.latAccel/C.gravity).toFixed(2);$('grip').textContent=Math.round(b.grip*100)+'%';$('gripBar').style.width=Math.min(100,b.grip*100)+'%';$('gripBar').style.background=b.grip>1?'#f36b53':'#c6eb56';
 $('load').textContent=Math.round(b.frontLoad*100)+'%';$('distance').textContent=Math.round(b.distance)+' m';$('surface').textContent=b.surface.toUpperCase();$('surface').style.color=b.surface==='asphalt'?'#c6eb56':'#ffd589';$('throttle').style.width=b.throttle*100+'%';$('brake').style.width=Math.max(b.brake,b.rearBrake)*100+'%';$('zero').textContent=zero===null?'—':zero.toFixed(2)+' s';$('stop').textContent=stop===null?'—':stop.toFixed(1)+' m';$('fps').textContent=Math.round(render.engine.getFps())+' FPS';
 const off=nearest(course,b.x,b.z).distance>course.width/2+5;const grip=b.grip>1.03;$('notice').textContent=off?'OFF COURSE · Reduced grip. Press R to reset.':grip?'TRACTION LIMIT · Ease throttle, brake or lean.':'';$('notice').style.display=running&&(off||grip)?'block':'none';map();
}
setCourse('straight');
render.engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.1,(now-clock)/1000);clock=now;
 if(running)stepper.advance(dt,tick);
 render.update(bike,dt);
 if(now-lastHud>65){hud();lastHud=now}
});
