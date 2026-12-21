/** Fixed-step, planar simcade surrogate. SI units; not a full multibody motorcycle solver. */
export const C = Object.freeze({
  gravity:9.81,mass:227,wheelbase:1.45, wheelRadius:.325, maxLean:Math.PI/3,
  gears:[2.67,2.05,1.65,1.39,1.22,1.09], primary:1.65, final:3.30, idle:1900,
  redline:18000, drag:.5*1.225*.31, rolling:25, efficiency:.91, lateralMu:1.65, longitudinalMu:1.14
});
const torqueCurve=[[1900,48],[4000,64],[6000,82],[8000,97],[10000,110],[12000,123],[14000,132],[16000,111],[18000,88]];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const damp=(x,t,k,dt)=>t+(x-t)*Math.exp(-k*dt);
export function torque(rpm){for(let i=1;i<torqueCurve.length;i++){const [b,y]=torqueCurve[i],[a,x]=torqueCurve[i-1]; if(rpm<=b)return x+(y-x)*clamp((rpm-a)/(b-a),0,1)}return 88}
export function createBike(spawn={x:0,z:0,heading:0}){return {...spawn,speed:0,lean:0,leanRate:0,steeringAngle:0,steer:0,throttle:0,brake:0,rearBrake:0,gear:1,rpm:C.idle,shiftCooldown:0,accel:0,latAccel:0,grip:0,slip:0,frontLoad:.49,surface:'asphalt',distance:0,elapsed:0,wheelAngle:0}}
export function stepBike(s,input,dt,surface='asphalt'){
  const mu=surface==='asphalt'?1:surface==='gravel'?.57:.40;
  s.elapsed+=dt;s.surface=surface;s.shiftCooldown=Math.max(0,s.shiftCooldown-dt);
  s.throttle=damp(s.throttle,clamp(input.throttle||0,0,1),5,dt);
  s.brake=damp(s.brake,clamp(input.brake||0,0,1),9,dt);
  s.rearBrake=damp(s.rearBrake,clamp(input.rearBrake||0,0,1),9,dt);
  s.steer=damp(s.steer,clamp(input.steer||0,-1,1),5,dt);
  const rpmInGear=g=>s.speed/C.wheelRadius*60/(2*Math.PI)*C.gears[g-1]*C.primary*C.final;
  if(!s.shiftCooldown){
    let next=s.gear;
    if(input.shift) next=clamp(s.gear+Math.sign(input.shift),1,6);
    else if(input.automatic!==false){if(rpmInGear(s.gear)>16700&&s.gear<6)next++;else if(rpmInGear(s.gear)<8500&&s.gear>1&&rpmInGear(s.gear-1)<15500)next--}
    if(next!==s.gear){s.gear=next;s.shiftCooldown=.13}
  }
  const wheelRPM=rpmInGear(s.gear),clutchRPM=C.idle+s.throttle*6000;
  s.rpm=damp(s.rpm,clamp(Math.max(wheelRPM,clutchRPM),C.idle,C.redline),13,dt);
  const ratio=C.gears[s.gear-1]*C.primary*C.final;
  const drive=torque(s.rpm)*ratio*C.efficiency/C.wheelRadius*s.throttle * (s.shiftCooldown>0?.15:1) * (wheelRPM>C.redline?.0:1);
  const brakeForce=(s.brake*.95+s.rearBrake*.25)*C.mass*C.gravity*C.longitudinalMu;
  const drag=C.drag*s.speed*s.speed+C.rolling;
  const driveAccel=clamp(drive/C.mass,0,10.25);
  const requestedLong=driveAccel-brakeForce/C.mass;
  const speed=Math.max(s.speed,.1);
  const leanTarget=s.steer*C.maxLean*clamp(s.speed/7,0,1);
  // Critically damped roll response: finite angular acceleration, no instantaneous roll.
  const omega=8.5;
  s.leanRate+=(omega*omega*(leanTarget-s.lean)-2*omega*s.leanRate)*dt;
  s.leanRate=clamp(s.leanRate,-2.6,2.6);
  s.lean=clamp(s.lean+s.leanRate*dt,-C.maxLean,C.maxLean);
  // Low-speed steering blend prevents singular curvature near standstill.
  const lowCurv=Math.tan(s.steer*.43)/C.wheelbase;
  const highCurv=C.gravity*Math.tan(s.lean)/(speed*speed);
  const mix=clamp((speed-3)/8,0,1);
  const requestedLat=speed*speed*(lowCurv*(1-mix)+highCurv*mix);
  const maxLong=C.gravity*C.longitudinalMu*mu,maxLat=C.gravity*C.lateralMu*mu;
  const demand=Math.hypot(requestedLong/maxLong,requestedLat/maxLat);
  const scale=1/Math.max(1,demand);
  s.grip=demand;s.slip=damp(s.slip,Math.max(0,demand-1),7,dt);
  s.latAccel=requestedLat*scale;
  // Geometric steering angle at walking speed, very small running slip angle at speed.
  const wheelSteer=Math.atan(C.wheelbase*s.latAccel/Math.max(s.speed*s.speed,1));
  const targetSteer=(1-mix)*s.steer*.43+mix*wheelSteer;
  s.steeringAngle=damp(s.steeringAngle,clamp(targetSteer,-.43,.43),12,dt);
  s.accel=requestedLong*scale-drag/C.mass;
  const old=s.speed;s.speed=Math.max(0,s.speed+s.accel*dt);
  if(s.speed===0)s.accel=0;
  const mid=(old+s.speed)/2;
  s.heading+=mid>.1?s.latAccel/Math.max(mid,1)*dt:0;
  s.heading=Math.atan2(Math.sin(s.heading),Math.cos(s.heading));
  s.x+=Math.sin(s.heading)*mid*dt;s.z+=Math.cos(s.heading)*mid*dt;
  s.distance+=mid*dt;s.wheelAngle+=(mid/C.wheelRadius)*dt;
  s.frontLoad=clamp(.49-s.accel*.63/(C.gravity*C.wheelbase),.08,.92);
  return s;
}
export class FixedStepper{
  constructor(hz=120){this.dt=1/hz;this.acc=0}
  advance(frame,fn){this.acc+=clamp(frame,0,.25);let n=0;while(this.acc+1e-10>=this.dt){fn(this.dt);this.acc-=this.dt;n++}return n}
}
