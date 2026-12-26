// Effective wheel-rate model at 120 Hz. SI: metres, N/m, kg, seconds.
// This is a reduced sprung-mass model, not an articulated fork linkage solver.
export const SAG=.035;
const axle={front:{mass:111,rate:27000,damping:2300,min:.006,max:.103},rear:{mass:116,rate:32000,damping:2450,min:.008,max:.092}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function updateSuspension(b,dt,normal=b.frontLoad,verticalG=1){
 for(const [key,c] of Object.entries(axle)){
  const travel=key+'Travel',velocity=key+'TravelVelocity',fraction=key==='front'?normal:1-normal,staticFraction=key==='front'?.49:.51;
  const force=227*9.81*(fraction*verticalG-staticFraction);
  const a=(force-c.rate*(b[travel]-SAG)-c.damping*b[velocity])/c.mass;
  b[velocity]+=a*dt;b[travel]+=b[velocity]*dt;
  if(b[travel]<c.min||b[travel]>c.max){b[travel]=clamp(b[travel],c.min,c.max);b[velocity]=0;}
 }
}
// Measured radial support envelope of the source tyre meshes (10-degree samples).
// In lean, the rounded tyre contacts its shoulder rather than pivoting on the rim centre.
const SUPPORT={rear:[.30848,.30584,.29549,.27963,.25928,.23385,.20566,.17347,.13602,.09443],front:[.28812,.28538,.27501,.25851,.23724,.20938,.17709,.14034,.10339,.06334]};
export function tyreSupport(axle,angle){
 const x=clamp(Math.abs(angle)*18/Math.PI,0,9),i=Math.min(8,Math.floor(x)),f=x-i;
 return SUPPORT[axle][i]*(1-f)+SUPPORT[axle][i+1]*f;
}
export function wheelOffset(frontTravel,rearTravel){
 const f=frontTravel-SAG,r=rearTravel-SAG;
 return {front:{y:f,z:-.43*f},rear:{y:r,z:.10*r}};
}
// Fit the two tyre support points to the cambered road plane. Chassis pitch
// and heave follow actual rendered axle positions; tyre spin is independent.
export function chassisContact(lean,bank,frontTravel,rearTravel){
 const offset=wheelOffset(frontTravel,rearTravel),s=Math.sin(lean),c=Math.cos(lean),nb=Math.sin(bank),ny=Math.cos(bank);
 const axles=[['rear',.307,-.7155],['front',.286,.7195]];
 const gap=(key,y,z,pitch)=>{
  y+=offset[key].y;z+=offset[key].z;
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  const centre=nb*s*y+ny*(cp*c*y-sp*z);
  const axleDot=clamp(nb*c-ny*cp*s,-1,1);
  return centre-tyreSupport(key,Math.asin(axleDot));
 };
 let pitch=0;
 for(let i=0;i<4;i++){
  const rear=gap(...axles[0],pitch),front=gap(...axles[1],pitch);
  pitch=clamp(pitch+(front-rear)/1.435,-.11,.11);
 }
 const g0=gap(...axles[0],pitch),g1=gap(...axles[1],pitch);
 return {pitch,heave:-Math.min(g0,g1)/Math.max(.9,ny),frontGap:g1-Math.min(g0,g1),rearGap:g0-Math.min(g0,g1),offset};
}

// The physics odometer uses a nominal .325 m wheel. The visual source tyres
// have distinct radii; use distance-based, continuous axle rotation.
export function wheelSpinAngles(nominalAngle){
 return [nominalAngle*.325/SUPPORT.rear[0],nominalAngle*.325/SUPPORT.front[0]];
}
