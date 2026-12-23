import { clamp, damp, C } from './physics.js';
// Pose index order matches the Blender authoring lattice.
const GRID=[[4,3,5],[1,0,2],[7,6,8]];
export function poseWeights(lean,stance){
 const x=clamp(lean,-1,1)+1,y=clamp(stance,-1,1)+1;
 const ix=Math.min(1,Math.floor(x)),iy=Math.min(1,Math.floor(y)),u=x-ix,v=y-iy;
 return [[GRID[iy][ix],(1-u)*(1-v)],[GRID[iy][ix+1],u*(1-v)],[GRID[iy+1][ix],(1-u)*v],[GRID[iy+1][ix+1],u*v]].filter(([,w])=>w>1e-7);
}
export function createPoseState(){return {lean:0,stance:0,pitch:0,look:0,footDown:0};}
export function updatePose(state,bike,dt,instant=false){
 const lean=clamp(bike.lean/C.maxLean+.22*(bike.hangOff??0)+.045*bike.leanRate+.12*(bike.steer??0)*clamp(bike.speed/15,0,1),-1,1);
 const tuck=clamp((bike.speed-12)/45,0,1)*(.45+.55*bike.throttle);
 const brake=clamp((bike.brake+.35*bike.rearBrake)*1.05+Math.max(0,-bike.accel/C.gravity)*.30,0,1)*clamp(bike.speed/6,0,1);
 const stance=clamp(brake-tuck*(1-brake),-1,1);
 const footDown=clamp(1-bike.speed/3.4,0,1)*clamp(1-Math.abs(bike.lean)/.35,0,1);
 const look=clamp(.16*(bike.steer??0)+.13*lean+.035*bike.leanRate,-.29,.29)*clamp(bike.speed/10,0,1);
 // Visible chassis pitch is a small load-dependent approximation, not suspension physics.
 const pitch=clamp((bike.frontTravel-bike.rearTravel)/C.wheelbase*.85,-.036,.036);
 for(const [key,value,rate] of [['lean',lean,8.5],['stance',stance,6.5],['pitch',pitch,9],['look',look,6],['footDown',footDown,8]]){
   state[key]=instant?value:damp(state[key],value,rate,dt);
 }
 return state;
}
