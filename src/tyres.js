// Reduced tread-energy/condition model for prototype racing slicks. Tunable
// synthetic parameters, not measured tyre manufacturer coefficients.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const FUEL_CAPACITY=17;
export const WARMER_TEMP=80;
export function tyreCondition(temp,wear){
 // Broad operating window; colder/overheated rubber and wear reduce available force.
 const cold=clamp((70-temp)/45,0,1),hot=clamp((temp-102)/35,0,1);
 return (1-.16*cold*cold-.19*hot*hot)*(1-.19*clamp(wear,0,1));
}
export function updateTyre(temp,wear,dt,{speed=0,demand=0,load=.5,surface='asphalt'}={}){
 const speedFactor=clamp(speed/65,0,1.5),strain=clamp(demand,0,2.4),sliding=Math.max(0,strain-1);
 const heat=speedFactor*(.23+.70*strain*strain+1.2*sliding)*clamp(load/.5,.25,1.7);
 const cooling=(temp-25)*(.0045+.00010*speed);
 const next=clamp(temp+(heat-cooling)*dt,25,155);
 const abrasion=surface==='grass'?.65:surface==='gravel'?1.45:1;
 const loss=speedFactor*(.000018+.000065*strain**2+.00022*sliding)*abrasion*(1+Math.max(0,next-105)/40);
 return {temp:next,wear:clamp(wear+loss*dt,0,1)};
}
export function burnFuel(fuel,power,dt){
 // 43 MJ/kg gasoline LHV, approximate 29% brake thermal efficiency.
 // Idle consumption is separate, and power is delivered drivetrain power.
 return Math.max(0,fuel-(.00040+Math.max(0,power)/(.29*43e6))*dt);
}
