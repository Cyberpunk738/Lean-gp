import {makeRoute,routePoint,wrapAngle} from './race.js';
import {nearest,roadAt} from './course.js';
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export function trackScenery(course){
 const route=makeRoute(course),half=course.width/2,boxes=[],trees=[],signs=[];
 const add=(material,p,w,h,d,y)=>{const road=roadAt(course,p.x,p.z,p.heading);boxes.push({material,x:p.x,z:p.z,heading:p.heading??0,w,h,d,y:y+road.height,pitch:road.grade});};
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
   if(course.id==='alder'||course.id==='oval'){add('wire',p,.045,.045,8.05,1.25);add('wire',p,.045,.045,8.05,1.65);add('wire',p,.045,.045,8.05,2.05);add('post',p,.08,1.45,.08,1.44);}
  }
 }
 if(course.id==='alder'){
  // Additional energy-absorbing walls on the outside of sharper bends.
  for(let s=7;s<route.total-7;s+=7){
   const k=wrapAngle(at(s+7,0).heading-at(s-7,0).heading);
   if(Math.abs(k)<.16)continue;
   const side=k>0?-1:1,p=at(s,side*(half+6.6));if(!safe(p,5.7))continue;
   add('tyreWall',p,.75,.68,6.9,.34);add('tyreCap',p,.79,.12,6.9,.72);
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
   const s=42+i*10,p=at(s,-half-23);if(!safe(p,11))continue;
   add('building',p,12,5.6,9.8,2.8);
   add('roof',p,13,.36,10.2,5.7);
   add('window',at(s,-half-16.9),.18,1.35,8.4,4.1);
   if(course.id==='alder'){
    for(let j=0;j<5;j++)add('doorTrim',at(s-4.0+j*2,-half-16.76),.12,1.44,.08,4.1);
    for(const y of [3.39,4.81])add('doorTrim',at(s,-half-16.76),.12,.07,8.55,y);
    add('steel',at(s,-half-16.55),.22,.18,9.6,3.23);
   }
   add('garage',at(s,-half-16.8),.2,2.5,7.6,1.25);
   if(course.id==='alder')signs.push({...at(s,-half-16.45),text:'PIT '+String(i+1).padStart(2,'0'),fascia:true});
   if(course.id==='alder'){for(let j=0;j<5;j++)add('doorTrim',at(s-3.6+j*1.8,-half-16.65),.12,2.5,.055,1.25);add('doorTrim',at(s,-half-16.6),.13,.12,8.3,2.55);add('roofVent',at(s,-half-23),2.5,.75,1.6,6.2);}
   const g=at(s,half+20);
   if(!safe(g,12))continue;
   for(let j=0;j<6;j++)add(j%2?'seat':'concrete',at(s,half+13+j*1.3),1.3,.45+j*.44,9.8,(.45+j*.44)/2);
   add('roof',at(s,half+17.1),10.2,.23,10,5.1);
   if(course.id==='alder'){add('steel',at(s,half+12),.11,4,.11,2.2);add('steel',at(s,half+13),.05,.07,9.8,1.2);}
   add('steel',at(s,half+21.2),.16,5.1,.16,2.55);
  }
  const gantry=at(0,0);
  add('roof',gantry,course.width+3,.85,.7,5.75);
  for(const side of [-1,1])add('steel',at(0,side*(half+1.3)),.36,5.8,.36,2.9);
  signs.push({...gantry,text:course.id==='alder'?'ALDER PARK':'LEAN GP',gantry:true});
 }
 // Numbered marshal shelters: outside the containment line, near corner approaches.
 if(course.id==='alder'){
  let last=-200,number=0;
  for(let s=190;s<route.total-70;s+=15){
   const k=wrapAngle(at(s+14,0).heading-at(s-14,0).heading);
   if(Math.abs(k)<.16||s-last<150)continue;
   const side=k>0?-1:1,p=at(s,side*(half+13.8));
   if(!safe(p,11))continue;
   last=s;number++;
   add('marshalBase',p,2.6,.30,3.2,.15);
   add('marshalBack',at(s,side*(half+14.9)),.18,2.2,3.0,1.35);
   add('roof',p,2.9,.18,3.35,2.6);
   for(const t of [-1.25,1.25])add('steel',at(s+t,side*(half+12.7)),.12,2.45,.12,1.25);
   add('marshalPanel',at(s,side*(half+12.8)),.14,.44,2.8,.62);
  }
 }
 const rand=seeded(5137);
 const xs=course.pts.map(p=>p.x),zs=course.pts.map(p=>p.z);
 const minX=Math.min(...xs)-100,maxX=Math.max(...xs)+100,minZ=Math.min(...zs)-100,maxZ=Math.max(...zs)+100;
 for(let i=0;i<(course.id==='alder'?650:410);i++){
  const x=minX+(maxX-minX)*rand(),z=minZ+(maxZ-minZ)*rand(),p={x,z};
  if(!safe(p,28)||boxes.some(b=>b.material==='building'&&Math.hypot(b.x-x,b.z-z)<18))continue;
  trees.push({x,z,y:roadAt(course,x,z).height,h:5+rand()*6,r:1.8+rand()*1.6,angle:rand()*Math.PI*2,tone:Math.floor(rand()*3)});
 }
 if(course.id==='alder'){
  // Staggered woodland belt behind runoff, with a clear pit/paddock zone.
  for(let s=170;s<route.total-70;s+=12)for(const side of [-1,1]){
   const p=at(s+(rand()-.5)*9,side*(half+34+rand()*43));
   if(!safe(p,28)||trees.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<6)||boxes.some(b=>b.material==='building'&&Math.hypot(b.x-p.x,b.z-p.z)<18))continue;
   trees.push({x:p.x,z:p.z,y:roadAt(course,p.x,p.z).height,h:6+rand()*7,r:2.5+rand()*2,angle:rand()*Math.PI*2,tone:Math.floor(rand()*3)});
  }
 }
 for(const p of signs){p.y=roadAt(course,p.x,p.z,p.heading).height;if(!p.gantry&&!p.fascia)add('post',p,.07,1.28,.07,.64);}return {boxes,trees,signs};
}

// Continuous bevelled kerb sections follow the circuit profile instead of
// floating rectangular blocks. Batched by paint color in the renderer.
// Visual-only: the existing surface grip and suspension model are unchanged.
export function kerbGeometry(course){
 const route=makeRoute(course),result={red:{positions:[],indices:[],uvs:[]},white:{positions:[],indices:[],uvs:[]}};
 if(!['alder','oval'].includes(course.id))return result;
 const half=course.width/2,profile=[[.10,.008],[.27,.052],[.77,.052],[.96,.008]];
 for(let s=3;s<route.total-3;s+=2.7){
  const bend=wrapAngle(routePoint(route,s+3).heading-routePoint(route,s-3).heading);
  if(Math.abs(bend)<.055)continue;
  const side=Math.sign(bend),g=result[Math.floor(s/2.7)%2?'red':'white'],base=g.positions.length/3;
  // Sample three cross sections to conform to elevation and changing heading.
  for(let j=0;j<3;j++){
   const along=s-1.35+j*1.35;
   for(const [width,height] of profile){
    const p=routePoint(route,along,side*(half+width)),road=roadAt(course,p.x,p.z);
    g.positions.push(p.x,road.height+height,p.z);g.uvs.push(width,along/2.7);
   }
  }
  for(let j=0;j<2;j++)for(let k=0;k<3;k++){
   const a=base+j*4+k,b=a+1,c=a+4,d=c+1;
   // Babylon's left-handed clockwise winding; mirror on opposite sides.
   if(side>0)g.indices.push(a,b,c,b,d,c);else g.indices.push(a,c,b,b,c,d);
  }
 }
 return result;
}
