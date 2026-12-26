import test from 'node:test';
import assert from 'node:assert/strict';
import {createBike} from '../src/physics.js';
import {createCourse,roadAt} from '../src/course.js';
import {stepOnCourse,recoverBike} from '../src/course-physics.js';
import {beginCrash,riderSlideSpeed} from '../src/crash-dynamics.js';
import {advancePlayerRecovery,fallDuration} from '../src/player-recovery.js';
import {remountFrame} from '../src/remount.js';
const dt=1/120;
function simulate(kind,speed,side,manualAt=Infinity,layout='straight'){
 const c=createCourse(layout),b=createBike({...c.spawn});
 b.speed=speed;b.lean=side*.8;b.fuel=11;
 beginCrash(b,kind,side);
 let elapsed=0,ready=false,time=0,firstRise=null;const phases=new Set();
 for(let i=0;i<120*20&&!ready;i++){
  stepOnCourse(b,{},dt,c);time+=dt;
  ({elapsed,ready}=advancePlayerRecovery(b,elapsed,time>=manualAt,dt));
  if(b.remount>0){
   firstRise??=time;
   assert.ok(b.slideTime>=fallDuration(b));
   assert.equal(b.speed,0);assert.equal(riderSlideSpeed(b),0);
   phases.add(remountFrame(b.remount,side).phase);
  }
 }
 assert.ok(ready,`${kind} ${speed} did not recover`);
 assert.deepEqual([...phases],['Getting up','Lifting motorcycle','Mounting motorcycle','Settling into saddle']);
 assert.equal(recoverBike(c,b),true);assert.equal(b.crashed,false);assert.equal(roadAt(c,b.x,b.z).surface,'asphalt');
 assert.ok(b.fuel>10&&b.fuel<=11);
 return {time,firstRise};
}
test('automatic recovery is bounded for low-side, high-side and impact across speeds and both sides',()=>{
 for(const kind of ['low-side','high-side','impact'])for(const speed of [3,25,50,85])for(const side of [-1,1]){
  const {time,firstRise}=simulate(kind,speed,side);
  assert.ok(firstRise<=3.26,`${kind}/${speed}: ${firstRise}`);
  assert.ok(time<=6,`${kind}/${speed}: ${time}`);
 }
});
test('R during a crash expedites the slide and retains all remount stages',()=>{
 for(const kind of ['low-side','high-side','impact']){
  const auto=simulate(kind,50,1);
  const quick=simulate(kind,50,1,.05);
  const late=simulate(kind,50,1,2);
  assert.ok(quick.time<3.6&&quick.time<auto.time);
  assert.ok(late.time<auto.time);
 }
});
test('Alder recovery also rejoins the asphalt safely',()=>{
 const {time}=simulate('impact',35,-1,Infinity,'alder');
 assert.ok(time<=6);
});
test('finished recovery stays ready while occupied rejoin is retried',()=>{
 const b=createBike();b.speed=0;beginCrash(b,'low-side',1);b.slideTime=5;b.riderSlide=null;
 let elapsed=0,ready=false;
 for(let i=0;i<120*6;i++)({elapsed,ready}=advancePlayerRecovery(b,elapsed,false,dt));
 assert.equal(ready,true);assert.equal(b.crashed,true);
 assert.equal(advancePlayerRecovery(b,elapsed,true,dt).ready,true);
});
