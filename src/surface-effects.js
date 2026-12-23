import {clamp} from './physics.js';
// Authorial visual cues only. Rate is capped per quality preset so runoff
// does not cause a large particle cost on integrated GPUs.
export function dustRate(bike,quality='balanced'){
 const loose=bike.surface==='gravel'?1:bike.surface==='grass'?.55:0;
 const speed=clamp((bike.speed-2)/20,0,1);
 return Math.round(loose*speed*(bike.crashed?1.0:.65+.35*bike.throttle)*(quality==='performance'?28:quality==='quality'?72:48));
}
