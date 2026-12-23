// A deterministic, simulation-time recovery animation. Bike physics remains
// crashed until the rider is back in the saddle and a clear rejoin is available.
export const REMOUNT_DURATION=4.2;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const keys=[
 {t:0,pose:9,x:1.48,y:.30,z:-.34,roll:1.42,lift:0},
 {t:.65,pose:9,x:.99,y:.58,z:-.34,roll:.12,lift:0},
 {t:1.35,pose:9,x:.72,y:.62,z:-.29,roll:0,lift:.12},
 {t:2.35,pose:10,x:.58,y:.93,z:-.29,roll:0,lift:1},
 {t:2.85,pose:10,x:.58,y:.93,z:-.32,roll:0,lift:1},
 {t:3.45,pose:11,x:.32,y:1.04,z:-.34,roll:0,lift:1},
 {t:REMOUNT_DURATION,pose:0,x:0,y:.93,z:-.29,roll:0,lift:1}
];
export function remountFrame(seconds,side=1){
 const t=Math.max(0,Math.min(REMOUNT_DURATION,seconds)),i=Math.max(0,keys.findIndex(k=>k.t>=t)-1),a=keys[i],b=keys[i+1],u=smooth((t-a.t)/(b.t-a.t));
 const sign=side>=0?1:-1,pose=k=>k.pose===11?(sign>0?11:12):k.pose;
 return {weights:[[pose(a),1-u],[pose(b),u]],hip:[mix(a.x,b.x,u)*sign,mix(a.y,b.y,u),mix(a.z,b.z,u)],roll:mix(a.roll,b.roll,u)*sign,lift:mix(a.lift,b.lift,u),groundWeight:smooth((t-.25)/.55)*(1-smooth((t-3.45)/.75)),gripWeight:smooth((t-.65)/.55)*(1-smooth((t-2.55)/.45)),phase:t<.65?'Getting up':t<2.35?'Lifting motorcycle':t<3.45?'Mounting motorcycle':'Settling into saddle'};
}
