import {makeRoute,routePoint,wrapAngle} from './race.js';
import {nearest} from './course.js';
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export function trackScenery(course){
 const route=makeRoute(course),half=course.width/2,boxes=[],trees=[],signs=[];
 const add=(material,p,w,h,d,y)=>boxes.push({material,x:p.x,z:p.z,heading:p.heading??0,w,h,d,y});
 const at=(s,l)=>routePoint(route,s,l);
 const safe=(p,margin=5.5)=>nearest(course,p.x,p.z).distance>half+margin;
 // Modular safety walls and guard rails outside the gravel margin. Non-collidable scenery.
 for(let s=4;s<route.total-5;s+=8){
  for(const side of [-1,1]){
   const p=at(s,side*(half+7.5));
   if(!safe(p))continue;
   add('concrete',p,.40,.55,8.06,.275);
   add('steel',p,.20,.27,8.03,.76);
   add('post',p,.10,1.65,.11,.825);
   if(course.id==='alder'||course.id==='oval')add('wire',p,.07,.06,8.05,1.5);
  }
 }
 if(course.closed){
  for(let s=20;s<route.total-180;s+=12){
   const turn=Math.abs(wrapAngle(at(s+10,0).heading-at(s-10,0).heading));
   const ahead=Math.abs(wrapAngle(at(s+140,0).heading-at(s+95,0).heading));
   if(turn<.04&&ahead>.28){
    for(const dist of [150,100,50]){
     const p=at(s+140-dist,-half-1);if(nearest(course,p.x,p.z).distance<half+.4)continue;
     signs.push({...p,text:String(dist)});
    }s+=160;
   }
  }
 }
 if(course.id==='alder'||course.id==='oval'){
  // Original pit complex and grandstand aligned with the long start straight.
  for(let i=0;i<10;i++){
   const s=42+i*10,p=at(s,-half-16);if(!safe(p,11))continue;
   add('building',p,12,5.6,9.8,2.8);
   add('roof',p,13,.36,10.2,5.7);
   add('window',at(s,-half-9.9),.18,1.35,8.4,4.1);
   add('garage',at(s,-half-9.8),.2,2.5,7.6,1.25);
   const g=at(s,half+20);
   if(!safe(g,12))continue;
   for(let j=0;j<6;j++)add(j%2?'seat':'concrete',at(s,half+13+j*1.3),1.3,.45+j*.44,9.8,(.45+j*.44)/2);
   add('roof',at(s,half+17.1),10.2,.23,10,5.1);
   add('steel',at(s,half+21.2),.16,5.1,.16,2.55);
  }
  const gantry=at(0,0);
  add('roof',gantry,course.width+3,.85,.7,5.75);
  for(const side of [-1,1])add('steel',at(0,side*(half+1.3)),.36,5.8,.36,2.9);
  signs.push({...gantry,text:course.id==='alder'?'ALDER PARK':'LEAN GP',gantry:true});
 }
 const rand=seeded(5137);
 const xs=course.pts.map(p=>p.x),zs=course.pts.map(p=>p.z);
 const minX=Math.min(...xs)-100,maxX=Math.max(...xs)+100,minZ=Math.min(...zs)-100,maxZ=Math.max(...zs)+100;
 for(let i=0;i<410;i++){
  const x=minX+(maxX-minX)*rand(),z=minZ+(maxZ-minZ)*rand(),p={x,z};
  if(!safe(p,28)||boxes.some(b=>b.material==='building'&&Math.hypot(b.x-x,b.z-z)<18))continue;
  trees.push({x,z,h:5+rand()*6,r:1.8+rand()*1.6,angle:rand()*Math.PI*2,tone:Math.floor(rand()*3)});
 }
 return {boxes,trees,signs};
}
