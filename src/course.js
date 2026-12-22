export const layouts={
 straight:{name:'Acceleration strip',description:'1,000 m straight · brake markers · gravel margins',width:15,spawn:{x:0,z:12,heading:0}},
 oval:{name:'Handling oval',description:'Two 400 m straights · 65 m radius corners',width:13,spawn:{x:0,z:12,heading:0}},
 alder:{name:'Alder Park Circuit',description:'Original 2.28 km circuit · crest, downhill and banked corners',width:14,spawn:{x:0,z:12,heading:0}},
 skid:{name:'Skidpad',description:'50 m radius · constant-radius cornering',width:15,spawn:{x:0,z:0,heading:0}}
};
export function createCourse(id){
 const cfg=layouts[id], pts=[];
 if(id==='straight'){for(let z=0;z<=1100;z+=8)pts.push({x:0,z});pts.push({x:0,z:1100})}
 if(id==='oval'){
   for(let z=0;z<=400;z+=8)pts.push({x:0,z});
   for(let i=1;i<=48;i++){let t=Math.PI*i/48;pts.push({x:65*(1-Math.cos(t)),z:400+65*Math.sin(t)})}
   for(let z=392;z>=0;z-=8)pts.push({x:130,z});
   for(let i=1;i<=48;i++){let t=Math.PI*i/48;pts.push({x:65*(1+Math.cos(t)),z:-65*Math.sin(t)})}
 }
 if(id==='alder'){
   // Closed uniform Catmull–Rom through an original set of control points.
   const points=[[0,0],[0,440],[85,620],[260,630],[365,505],[535,540],[625,390],[510,225],[405,260],[320,115],[220,-20],[105,-65]];
   const n=points.length;
   for(let i=0;i<n;i++){
     const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n];
     const count=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/4);
     for(let j=0;j<count;j++){const t=j/count,t2=t*t,t3=t2*t;const v=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);pts.push({x:v(0),z:v(1)})}
   }
   pts.push({...pts[0]});
 }
 if(id==='skid'){for(let i=0;i<=96;i++){let t=2*Math.PI*i/96;pts.push({x:50*(1-Math.cos(t)),z:50*Math.sin(t)})}}
 const cache=cacheGeometry(pts,id);
 const spawn=id==='alder'?{...pts[5],heading:Math.atan2(pts[6].x-pts[4].x,pts[6].z-pts[4].z)}:cfg.spawn;
 return {id,...cfg,spawn,pts,closed:id!=='straight',...cache};
}
// Profile follows the original lap rather than world axes, with a flat pit straight
// and smooth grades at crests and valleys. Elevations are original design metres.
const ELEVATION=[[0,0],[.095,0],[.21,8],[.34,16],[.46,11],[.57,2],[.68,-7],[.80,-4],[.91,1],[1,0]];
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
function elevationAt(s,total){
 const u=limit(s/total,0,1);let i=1;while(i<ELEVATION.length-1&&u>ELEVATION[i][0])i++;
 const [a,h0]=ELEVATION[i-1],[b,h1]=ELEVATION[i],t=limit((u-a)/(b-a),0,1);
 const height=h0+(h1-h0)*t*t*(3-2*t);
 const grade=Math.atan((h1-h0)*6*t*(1-t)/((b-a)*total));
 const verticalCurvature=(h1-h0)*6*(1-2*t)/(((b-a)*total)**2);
 return {height,grade,verticalCurvature};
}
const CELL=24, SEARCH_MARGIN=24;
const bucketKey=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
function indexSegments(segments){
 const buckets=new Map();
 for(const seg of segments){
  const minX=Math.floor((Math.min(seg.a.x,seg.b.x)-SEARCH_MARGIN)/CELL),maxX=Math.floor((Math.max(seg.a.x,seg.b.x)+SEARCH_MARGIN)/CELL);
  const minZ=Math.floor((Math.min(seg.a.z,seg.b.z)-SEARCH_MARGIN)/CELL),maxZ=Math.floor((Math.max(seg.a.z,seg.b.z)+SEARCH_MARGIN)/CELL);
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   const key=x+','+z;let group=buckets.get(key);if(!group)buckets.set(key,group=[]);group.push(seg);
  }
 }
 return buckets;
}
function cacheGeometry(pts,id){
 const segments=[],arc=[0];let total=0;
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(len<1e-8)continue;
  segments.push({a,b,dx,dz,len,len2:len*len,s:total,heading:Math.atan2(dx,dz),index:i-1});
  total+=len;arc.push(total);
 }
 const n=pts.length-1,profile=pts.map((p,i)=>{
  if(id!=='alder')return {height:0,grade:0,bank:0,verticalCurvature:0,s:arc[i]??total};
  const j=i%n,a=pts[(j-5+n)%n],b=pts[(j+5)%n];
  const h0=Math.atan2(p.x-a.x,p.z-a.z),h1=Math.atan2(b.x-p.x,b.z-p.z);
  const k=Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0))/Math.max(8,(Math.hypot(p.x-a.x,p.z-a.z)+Math.hypot(b.x-p.x,b.z-p.z))/2);
  const s=arc[i]??total;
  const bank=limit(k*4.6,-.066,.066);
  return {...elevationAt(s,total),bank,s};
 });
 // Last point is the same physical point on a closed route.
 if(id!=='straight')profile[profile.length-1]={...profile[0],s:total};
 return {segments,total,profile,spatialIndex:indexSegments(segments)};
}
function nearestFrom(course,x,z,segments){
 let best=Infinity,along=0,lateral=0,index=0,tBest=0,heading=0;
 for(const seg of segments){
  const {a,dx,dz,len,len2,s}=seg;
  const t=limit(((x-a.x)*dx+(z-a.z)*dz)/len2,0,1);
  const ox=x-a.x-t*dx,oz=z-a.z-t*dz,d=ox*ox+oz*oz;
  if(d<best){best=d;along=s+len*t;lateral=(ox*dz-oz*dx)/len;index=seg.index;tBest=t;heading=seg.heading}
 }
 return {distance:Math.sqrt(best),along,total:course.total,lateral,index,t:tBest,heading};
}
// Every segment closer than SEARCH_MARGIN is guaranteed to be in the bucket.
 // Keep the full exact scan for distant scenery and off-track positions.
export function nearestBrute(course,x,z){return nearestFrom(course,x,z,course.segments);}
export function nearest(course,x,z){
 const candidates=course.spatialIndex?.get(bucketKey(x,z));
 if(candidates?.length){
  const result=nearestFrom(course,x,z,candidates);
  if(result.distance<SEARCH_MARGIN)return result;
 }
 return nearestBrute(course,x,z);
}
export function trackProfile(course,n){
 const a=course.profile[n.index],b=course.profile[n.index+1]??a,lerp=k=>a[k]+(b[k]-a[k])*n.t;
 return {height:lerp('height'),grade:lerp('grade'),bank:lerp('bank'),verticalCurvature:lerp('verticalCurvature')};
}
export function runoffWidth(course,bank,side){
 return course.id==='alder'&&side*bank<0?limit(Math.abs(bank)/.066,0,1)*3.6:0;
}
export function profileHeight(course,profile,lateral){
 return profile.height-Math.tan(profile.bank)*limit(lateral,-course.width/2-5,course.width/2+5);
}
export function roadAt(course,x,z,heading){
 const n=nearest(course,x,z),p=trackProfile(course,n),side=Math.sign(n.lateral),half=course.width/2;
 const type=n.distance<=half?'asphalt':n.distance<=half+runoffWidth(course,p.bank,side)?'runoff':n.distance<=half+5?'gravel':'grass';
 let height=profileHeight(course,p,n.lateral);
 if(course.id==='alder'){
  const t=limit((n.distance-half-25)/90,0,1),smooth=t*t*(3-2*t);
  // Distant rolling terrain; immediate trackside grass follows the profile.
  const hill=5*Math.sin(x*.008)*Math.cos(z*.006)+3*Math.cos((x+z)*.009);
  height=height*(1-smooth)+hill*smooth;
 }
 const diff=(heading??n.heading)-n.heading,c=Math.cos(diff),s=Math.sin(diff);
 const slope=Math.tan(p.grade),camber=Math.tan(p.bank);
 return {...n,surface:type,height,verticalCurvature:p.verticalCurvature*c*c,grade:Math.atan(slope*c-camber*s),bank:Math.atan(camber*c+slope*s)};
}
export function surfaceAt(course,x,z){return roadAt(course,x,z).surface}
