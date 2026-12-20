export const layouts={
 straight:{name:'Acceleration strip',description:'1,000 m straight · brake markers · gravel margins',width:15,spawn:{x:0,z:12,heading:0}},
 oval:{name:'Handling oval',description:'Two 400 m straights · 65 m radius corners',width:13,spawn:{x:0,z:12,heading:0}},
 alder:{name:'Alder Park Circuit',description:'Original flowing road circuit · elevation-free test layout',width:14,spawn:{x:0,z:12,heading:0}},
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
 const spawn=id==='alder'?{...pts[5],heading:Math.atan2(pts[6].x-pts[4].x,pts[6].z-pts[4].z)}:cfg.spawn;return {id,...cfg,spawn,pts,closed:id!=='straight'};
}
export function nearest(course,x,z){
 let best=Infinity,along=0,progress=0;
 for(let i=1;i<course.pts.length;i++){
   const a=course.pts[i-1],b=course.pts[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;
   if(l2<1e-9)continue;
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2));
   const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
   if(d<best){best=d;along=progress+Math.sqrt(l2)*t}
   progress+=Math.sqrt(l2);
 }
 return {distance:Math.sqrt(best),along,total:progress};
}
export function surfaceAt(course,x,z){const d=nearest(course,x,z).distance;return d<=course.width/2?'asphalt':d<=course.width/2+5?'gravel':'grass'}
