// Player-only simcade recovery pacing. The physical fall is still shown;
// after it lands, shorten the remaining slide rather than making the player wait.
// All timings use simulation seconds, not a frame count.
import {RECOVERY_DELAY,recoveryClock} from './course-physics.js';
import {riderSlideSpeed,recoveryRiseDuration} from './crash-dynamics.js';
import {REMOUNT_DURATION} from './remount.js';
export const MAX_CRASH_SLIDE=3;
export const QUICK_SETTLE=.45;
export const REMOUNT_RATE=2;
export const QUICK_REMOUNT_RATE=2.8;
export function fallDuration(bike){return bike.crashKind==='high-side'?1.12:.55;}
export function advancePlayerRecovery(bike,elapsed,requested,dt){
 if(!bike.crashed)return {elapsed:0,ready:false};
 if(requested&&bike.recoveryRequestTime===null)bike.recoveryRequestTime=bike.slideTime;
 const fall=fallDuration(bike);
 if(bike.remount===0&&bike.slideTime>=fall){
  const quick=bike.recoveryRequestTime;
  const end=quick==null?MAX_CRASH_SLIDE:Math.min(MAX_CRASH_SLIDE,Math.max(fall,quick)+QUICK_SETTLE);
  // Linear envelope on the remaining speed, layered over surface friction.
  // At the deadline both independently moving bodies are stationary.
  const remaining=Math.max(0,end-bike.slideTime);
  const factor=remaining/(remaining+dt);
  bike.speed*=factor;
  if(bike.riderSlide){bike.riderSlide.vx*=factor;bike.riderSlide.vz*=factor;}
 }
 elapsed=recoveryClock(bike,elapsed,dt);
 if(bike.speed>=.5||riderSlideSpeed(bike)>=.5||bike.slideTime<fall)return {elapsed,ready:false};
 if(bike.remount>0||requested||elapsed>=RECOVERY_DELAY){
  bike.speed=0;
  if(bike.riderSlide){bike.riderSlide.vx=0;bike.riderSlide.vz=0;}
  if(!bike.recoveryRise)bike.recoveryRise=recoveryRiseDuration(bike);
  const rate=requested?QUICK_REMOUNT_RATE:REMOUNT_RATE;
  // First phase includes getting to the motorcycle, then play the remaining
  // authored pose timeline faster, with every stage preserved.
  const advance=bike.remount<.65?.65/bike.recoveryRise*(requested?1.4:1):rate;
  bike.remount=Math.min(REMOUNT_DURATION,bike.remount+dt*advance);
 }
 return {elapsed,ready:bike.remount>=REMOUNT_DURATION};
}
