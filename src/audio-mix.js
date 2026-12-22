import {clamp} from './physics.js';
// Fictional uneven four-cylinder firing pattern over a 720-degree four-stroke cycle.
// This is a synthesized voice, not measured or calibrated to a specific engine.
const fires=[0,.22,.50,.72];
export function firingSpectrum(harmonics=48,tone='exhaust'){
 const real=new Float32Array(harmonics+1),imag=new Float32Array(harmonics+1);
 for(let h=1;h<=harmonics;h++){
  let a=0,b=0;
  for(const t of fires){a+=Math.cos(2*Math.PI*h*t);b-=Math.sin(2*Math.PI*h*t);}
  const rolloff=1/(1+(tone==='overrun'?.11:.026)*h*h);
  real[h]=a*rolloff;imag[h]=-b*rolloff;
 }
 return {real,imag};
}
export function engineMix(b){
 const throttle=clamp(b.throttle,0,1),rpm=clamp(b.rpm,1900,18000),rev=(rpm-1900)/16100;
 const cutting=b.shiftCooldown>0,limiter=rpm>17400&&throttle>.75;
 const load=throttle*(cutting?.16:limiter?.66:1),coast=(1-throttle)*rev;
 const speed=clamp(b.speed/90,0,1),brake=clamp((b.brake??0)+(b.rearBrake??0)*.4,0,1);
 const slide=clamp(b.rearSlide??0,0,1),scrubDemand=Math.max(clamp(b.slip,0,1),slide*.7);
 return {frequency:rpm/120,volume:.045+load*.18,cutoff:550+rpm*.19+load*1750,intake:.013+load*.078,
  exhaustLoad:.022+load*.18,exhaustCoast:.045+coast*.078,coastCutoff:480+rev*1550,
  mechanical:rev*(.017+load*.018),mechanicalFrequency:rpm/60*3.2,
  whine:clamp(b.speed/35,0,1)*(.009+load*.012),whineFrequency:110+b.speed*(8+2*(7-(b.gear??1))),
  overrun:coast*.028,wind:speed*speed*.16,
  road:clamp(b.speed/35,0,1)*(b.surface==='gravel'?.095:b.surface==='grass'?.065:.013),
  scrub:(scrubDemand*.06+brake*clamp((b.abs??0),0,1)*.02)*clamp(b.speed/14,0,1),
  scrape:b.crashed?clamp(b.speed/22,0,1)*.16:0};
}
export function relativeVoice(player,other){
 const dx=other.x-player.x,dz=other.z-player.z,distance=Math.max(1,Math.hypot(dx,dz));
 const vx=other.speed*Math.sin(other.heading)-player.speed*Math.sin(player.heading);
 const vz=other.speed*Math.cos(other.heading)-player.speed*Math.cos(player.heading);
 const closing=-(dx*vx+dz*vz)/distance;
 return {distance,closing,pan:clamp((dx*Math.cos(player.heading)-dz*Math.sin(player.heading))/distance,-1,1),
   gain:clamp(1/(1+(distance/8)**2),0,1)*.055,doppler:clamp(343/(343-closing),.8,1.25)};
}
