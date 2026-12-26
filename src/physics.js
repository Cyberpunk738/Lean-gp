import {beginCrash,updateCrashYaw,updateRearSlide} from './crash-dynamics.js';
import {tyreCondition,updateTyre,burnFuel,FUEL_CAPACITY,WARMER_TEMP} from './tyres.js';
import {updateSuspension} from './suspension.js';
/** 120 Hz planar motorcycle model, SI units. Independent tyre contact budgets,
 * quasi-static load transfer, damped roll response and simulated control aids.
 * No rigid-body tyre carcass, suspension linkage or measured manufacturer data. */
export const C = Object.freeze({
  gravity:9.81,mass:227,wheelbase:1.45,wheelRadius:.325,maxLean:Math.PI/3,
  cgHeight:.63,staticFront:.49,
  gears:[2.67,2.05,1.65,1.39,1.22,1.09],primary:1.65,final:3.30,idle:1900,
  redline:18000,drag:.5*1.225*.31,rolling:25,efficiency:.91,lateralMu:1.65,longitudinalMu:1.22
});
const torqueCurve=[[1900,48],[4000,64],[6000,82],[8000,97],[10000,110],[12000,123],[14000,132],[16000,111],[18000,88]];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const damp=(x,t,k,dt)=>t+(x-t)*Math.exp(-k*dt);
export function torque(rpm){for(let i=1;i<torqueCurve.length;i++){const [b,y]=torqueCurve[i],[a,x]=torqueCurve[i-1];if(rpm<=b)return x+(y-x)*clamp((rpm-a)/(b-a),0,1)}return 88}
const SURFACE={asphalt:{mu:1,rolling:25},runoff:{mu:.82,rolling:40},gravel:{mu:.54,rolling:120},grass:{mu:.37,rolling:185}};
export function createBike(spawn={x:0,z:0,heading:0}){
 return {...spawn,speed:0,lean:0,leanRate:0,steeringAngle:0,steer:0,hangOff:0,effectiveLean:0,tyreLat:0,frontSlipAngle:0,rearSlipAngle:0,brakeStandUp:0,throttle:0,brake:0,rearBrake:0,gear:1,rpm:C.idle,
 shiftCooldown:0,accel:0,latAccel:0,grip:0,slip:0,frontLoad:C.staticFront,frontGrip:0,rearGrip:0,frontTravel:.035,rearTravel:.035,frontTravelVelocity:0,rearTravelVelocity:0,verticalG:1,frontTemp:WARMER_TEMP,rearTemp:WARMER_TEMP,frontWear:0,rearWear:0,fuel:FUEL_CAPACITY,
 tc:0,abs:0,lossRisk:0,crashed:false,crashKind:'low-side',crashSpeed:0,crashSide:1,crashYaw:0,crashYawRate:0,rearSlide:0,priorRearDemand:0,slideTime:0,remount:0,riderSlide:null,recoveryRise:0,recoveryRequestTime:null,grade:0,bank:0,roadHeight:0,surface:'asphalt',distance:0,elapsed:0,wheelAngle:0};
}
export function tyreBudget(longitudinal,lateral,load,mu=1){
 // Forces are expressed as equivalent accelerations on the combined bike/rider mass.
 // Mild load sensitivity: doubling normal force does not quite double available grip.
 const sensitivity=clamp((Math.max(.02,load)/.5)**(-.085),.9,1.14);
 const maxX=C.gravity*C.longitudinalMu*load*mu*sensitivity;
 const maxY=C.gravity*C.lateralMu*load*mu*sensitivity;
 const demand=Math.hypot(longitudinal/Math.max(.01,maxX),lateral/Math.max(.01,maxY));
 const scale=1/Math.max(1,demand);
 return {longitudinal:longitudinal*scale,lateral:lateral*scale,demand,scale,maxX,maxY};
}
// At walking speed, balance lean follows actual steering curvature. Blend
// continuously into rider-commanded racing lean as countersteering takes over.
export function steeringBalance(steer,speed){
 const t=clamp((speed-3)/8,0,1),blend=t*t*(3-2*t);
 const steering=steer*.43/(1+(speed/5.5)**2);
 const curvature=Math.tan(steering)/C.wheelbase;
 const lowLean=Math.atan(speed*speed*curvature/C.gravity);
 return {blend,steering,curvature,lean:lowLean*(1-blend)+steer*C.maxLean*blend};
}
export function normalFront(accel,grade=0){
 return clamp(C.staticFront-(accel+C.gravity*Math.sin(grade))*C.cgHeight/(C.gravity*C.wheelbase*Math.max(.8,Math.cos(grade))),.055,.945);
}
function move(s,old,dt){
 const mid=(old+s.speed)/2;
 s.heading+=mid>.1?s.latAccel/Math.max(mid,1)*dt:0;
 s.heading=Math.atan2(Math.sin(s.heading),Math.cos(s.heading));
 s.x+=Math.sin(s.heading)*mid*dt;s.z+=Math.cos(s.heading)*mid*dt;s.distance+=mid*dt;s.wheelAngle+=mid/C.wheelRadius*dt;
}
export function stepBike(s,input,dt,surface='asphalt'){
 const env=typeof surface==='string'?{surface}:surface;
 const type=env.surface??'asphalt',road=SURFACE[type]??SURFACE.grass,grade=clamp(env.grade??0,-.24,.24),bank=clamp(env.bank??0,-.18,.18);
 const verticalG=clamp(1+(env.verticalCurvature??0)*s.speed*s.speed/C.gravity,.68,1.38);s.verticalG=verticalG;
 s.elapsed+=dt;s.surface=type;s.grade=grade;s.bank=bank;s.roadHeight=env.height??0;
 const old=s.speed;
 if(s.crashed){
  s.slideTime+=dt;updateCrashYaw(s,dt);s.throttle=damp(s.throttle,0,12,dt);s.brake=0;s.rearBrake=0;s.tc=0;s.abs=0;s.latAccel=0;
  s.lean=damp(s.lean,s.crashSide*1.49,8,dt);s.leanRate=0;s.steeringAngle=damp(s.steeringAngle,0,10,dt);
  s.accel=-Math.min(old/dt,C.gravity*(type==='asphalt'?.6:.43)+.002*old*old);s.speed=Math.max(0,old+s.accel*dt);
  s.rpm=damp(s.rpm,C.idle,7,dt);s.grip=0;s.frontSlipAngle=damp(s.frontSlipAngle,0,8,dt);s.rearSlipAngle=damp(s.rearSlipAngle,0,8,dt);s.frontGrip=0;s.rearGrip=0;s.slip=damp(s.slip,0,4,dt);
  conditionTyres(s,dt,type,0,0);s.fuel=burnFuel(s.fuel,0,dt);move(s,old,dt);return s;
 }
 s.shiftCooldown=Math.max(0,s.shiftCooldown-dt);
 s.throttle=damp(s.throttle,clamp(input.throttle||0,0,1),5,dt);
 s.brake=damp(s.brake,clamp(input.brake||0,0,1),9,dt);
 s.rearBrake=damp(s.rearBrake,clamp(input.rearBrake||0,0,1),9,dt);
 s.steer=damp(s.steer,clamp(input.steer||0,-1,1),5,dt);
 const rpmInGear=g=>s.speed/C.wheelRadius*60/(2*Math.PI)*C.gears[g-1]*C.primary*C.final;
 if(!s.shiftCooldown){
  let next=s.gear;
  if(input.shift)next=clamp(s.gear+Math.sign(input.shift),1,6);
  else if(input.automatic!==false){if(rpmInGear(s.gear)>16700&&s.gear<6)next++;else if(rpmInGear(s.gear)<8500&&s.gear>1&&rpmInGear(s.gear-1)<15500)next--}
  if(next!==s.gear){s.gear=next;s.shiftCooldown=.13}
 }
 const wheelRPM=rpmInGear(s.gear),clutchRPM=C.idle+s.throttle*6000;
 s.rpm=damp(s.rpm,clamp(Math.max(wheelRPM,clutchRPM),C.idle,C.redline),13,dt);
 const ratio=C.gears[s.gear-1]*C.primary*C.final;
 const mass=C.mass-FUEL_CAPACITY+s.fuel;
 const drive=(s.fuel>0?1:0)*torque(s.rpm)*ratio*C.efficiency/C.wheelRadius*s.throttle*(s.shiftCooldown>0?.15:1)*(wheelRPM>C.redline?0:1);
 // Anti-wheelie load target, drag and engine braking. Drive acts only at the rear.
 const maxDrive=C.gravity*(C.staticFront-.055)*C.wheelbase/C.cgHeight;
 const engineBrake=(1-s.throttle)*clamp(s.rpm/C.redline,0,1)*.78*clamp(s.speed/5,0,1);
 const driveAccel=clamp(drive/mass,0,maxDrive);
 const frontBrake=s.brake*10.0,rearBrake=s.brake*.65+s.rearBrake*3.1;
 const drag=(C.drag*s.speed*s.speed+road.rolling)/mass;
 const hill=C.gravity*Math.sin(grade);
 const speed=Math.max(s.speed,.1),balance=steeringBalance(s.steer,s.speed),mix=balance.blend;
 // The rider moves inward before the chassis: combined CG shifts ~5 cm at full
 // hang-off, reducing the chassis lean needed for the same cornering force.
 const hangTarget=s.steer*clamp((s.speed-7)/18,0,1);
 s.hangOff=damp(s.hangOff,hangTarget,5.5,dt);
 const bodyAngle=Math.atan(.058*s.hangOff/C.cgHeight);
 // Front braking generates a small stand-up tendency through the tyre's
 // contact geometry. The rider can counter it by maintaining turn input.
 const standTarget=Math.sign(s.lean)*Math.min(.13,Math.abs(s.lean)*.16)*s.brake*mix;
 s.brakeStandUp=damp(s.brakeStandUp,standTarget,8,dt);
 const leanTarget=balance.lean-bodyAngle-s.brakeStandUp;
 const omega=8.5*(.86+.14*clamp(s.speed/20,0,1));
 s.leanRate+=(omega*omega*(leanTarget-s.lean)-2*omega*s.leanRate)*dt;
 s.leanRate=clamp(s.leanRate,-2.6,2.6);
 s.lean=clamp(s.lean+s.leanRate*dt,-C.maxLean,C.maxLean);
 s.effectiveLean=clamp(s.lean+bodyAngle,-C.maxLean,C.maxLean);
 const lowCurv=balance.curvature,highCurv=C.gravity*Math.tan(s.effectiveLean)/(speed*speed);
 const requestedLat=speed*speed*(lowCurv*(1-mix)+highCurv*mix);
 // Positive banking supports a right-hand turn. Gravity component reduces tyre-side force.
 const bankSupport=C.gravity*Math.sin(bank)*mix;
 // First-order carcass relaxation length: lateral load does not appear instantly.
 s.tyreLat=damp(s.tyreLat,requestedLat-bankSupport,clamp(speed/.55,12,70),dt);
 const tireLat=s.tyreLat,muFront=road.mu*tyreCondition(s.frontTemp,s.frontWear),muRear=road.mu*tyreCondition(s.rearTemp,s.rearWear);
 // Predict dynamic normal loads with a few bounded fixed-point iterations.
 // Lateral force division blends static moment balance toward dynamic normal load.
 let normal=normalFront(driveAccel-frontBrake-rearBrake-engineBrake-drag-hill,grade);
 let f,r,actual=0;
 for(let i=0;i<5;i++){
  const split=.35*C.staticFront+.65*normal;
  f=tyreBudget(-frontBrake,tireLat*split,normal*verticalG,muFront);
  r=tyreBudget(driveAccel-rearBrake-engineBrake,tireLat*(1-split),(1-normal)*verticalG,muRear);
  actual=f.longitudinal+r.longitudinal-drag-hill;
  normal=.5*normal+.5*normalFront(actual,grade);
 }
 s.frontLoad=damp(s.frontLoad,normal,18,dt);
 s.frontGrip=f.demand;s.rearGrip=r.demand;
 // Equivalent tyre slip-angle estimates from load-sensitive cornering
 // stiffness. These are derived from contact force, not a full tyre carcass.
 const slipAngle=(contact,load)=>Math.atan2(contact.lateral,Math.max(.9,72*load));
 s.frontSlipAngle=damp(s.frontSlipAngle,s.speed>2?slipAngle(f,normal):0,16,dt);
 s.rearSlipAngle=damp(s.rearSlipAngle,s.speed>2?slipAngle(r,1-normal):0,16,dt);
 // Aggregate force demand is a useful surface comparison; individual contact
 // demands remain separately exposed (a lightly loaded rear may saturate first).
 const reqLong=driveAccel-frontBrake-rearBrake-engineBrake;
 s.grip=Math.hypot(reqLong/(C.gravity*C.longitudinalMu*road.mu),tireLat/(C.gravity*C.lateralMu*road.mu));
 s.tc=driveAccel>.15?clamp(1-r.scale,0,1):0;s.abs=Math.max(frontBrake>.15?clamp(1-f.scale,0,1):0,rearBrake>.15?clamp(1-r.scale,0,1):0);
 s.slip=damp(s.slip,Math.max(0,s.grip-1),7,dt);
 s.latAccel=f.lateral+r.lateral+bankSupport;
 // Countersteer transient precedes a change in lean; steering approaches kinematic angle thereafter.
 const wheelSteer=Math.atan(C.wheelbase*s.latAccel/Math.max(s.speed*s.speed,1));
 const counter=-s.leanRate*.023*mix;
 const targetSteer=(1-mix)*balance.steering+mix*wheelSteer+counter;
 s.steeringAngle=damp(s.steeringAngle,clamp(targetSteer,-.43,.43),14,dt);
 s.accel=actual;s.speed=Math.max(0,s.speed+s.accel*dt);
 if(s.speed===0)s.accel=0;
 // Damped effective wheel rates with crest/valley load and mechanical travel stops.
 updateSuspension(s,dt,s.frontLoad,verticalG);
 // Intervening aids cap actual slip energy: requested demand is not sustained wheelspin.
 const thermalDemand=t=>Math.min(1,t.demand)+Math.min(.18,Math.max(0,t.demand-1)*.12);
 conditionTyres(s,dt,type,thermalDemand(f),thermalDemand(r));s.fuel=burnFuel(s.fuel,Math.max(0,r.longitudinal)*mass*s.speed/C.efficiency,dt);
 // Sustained inability to support the requested lean creates a recoverable low-side.
 const lateralDeficit=Math.max(0,Math.abs(requestedLat)-Math.abs(s.latAccel))/C.gravity;
 const risk=(Math.abs(s.lean)>.72&&s.speed>11&&Math.max(s.frontGrip,s.rearGrip)>1.13)?clamp((lateralDeficit-.24)*1.0,0,1.4):0;
 s.lossRisk=clamp(s.lossRisk+(risk>0?risk:-1.8)*dt,0,1);
 if(updateRearSlide(s,r,f,dt))beginCrash(s,'high-side',-(Math.sign(s.lean)||1));
 else if(s.lossRisk>.7)beginCrash(s,'low-side');
 move(s,old,dt);return s;
}
function conditionTyres(s,dt,surface,f,r){
 for(const [axle,demand,load] of [['front',f,s.frontLoad],['rear',r,1-s.frontLoad]]){
  const t=updateTyre(s[axle+'Temp'],s[axle+'Wear'],dt,{speed:s.speed,demand,load,surface});
  s[axle+'Temp']=t.temp;s[axle+'Wear']=t.wear;
 }
}
export class FixedStepper{
 constructor(hz=120,maxFrame=.25){this.dt=1/hz;this.acc=0;this.droppedTime=0;this.maxFrame=maxFrame}
 advance(frame,fn){const accepted=clamp(frame,0,this.maxFrame);this.droppedTime+=Math.max(0,frame-accepted);this.acc+=accepted;let n=0;while(this.acc+1e-10>=this.dt){fn(this.dt);this.acc-=this.dt;n++}return n}
}
