import {clamp} from './physics.js';
// Fictional uneven four-cylinder firing pattern over a 720-degree four-stroke cycle.
// This is a synthesized voice, not measured or calibrated to a specific engine.
const fires=[0,.22,.50,.72];
export function firingSpectrum(harmonics=48){
 const real=new Float32Array(harmonics+1),imag=new Float32Array(harmonics+1);
 for(let h=1;h<=harmonics;h++){
  let a=0,b=0;
  for(const t of fires){a+=Math.cos(2*Math.PI*h*t);b-=Math.sin(2*Math.PI*h*t);}
  const rolloff=1/(1+.035*h*h);
  real[h]=a*rolloff;imag[h]=-b*rolloff;
 }
 return {real,imag};
}
export function engineMix(b){
 const load=clamp(b.throttle,0,1)*(b.shiftCooldown>0?.23:1),rpm=clamp(b.rpm,1900,18000);
 return {frequency:rpm/120,volume:.045+load*.20,cutoff:650+rpm*.18+load*1700,intake:.015+load*.085,
  wind:clamp((b.speed/90)**2*.16,0,.16),road:clamp(b.speed/35,0,1)*(b.surface==='gravel'?.095:b.surface==='grass'?.065:.013),
  scrub:clamp(b.slip,0,1)*clamp(b.speed/14,0,1)*.065};
}
export function relativeVoice(player,other){
 const dx=other.x-player.x,dz=other.z-player.z,distance=Math.max(1,Math.hypot(dx,dz));
 const vx=other.speed*Math.sin(other.heading)-player.speed*Math.sin(player.heading);
 const vz=other.speed*Math.cos(other.heading)-player.speed*Math.cos(player.heading);
 const closing=-(dx*vx+dz*vz)/distance;
 return {distance,closing,pan:clamp((dx*Math.cos(player.heading)-dz*Math.sin(player.heading))/distance,-1,1),
   gain:clamp(1/(1+(distance/8)**2),0,1)*.055,doppler:clamp(343/(343-closing),.8,1.25)};
}
