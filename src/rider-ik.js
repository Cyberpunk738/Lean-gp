// Solve a two-link limb in world coordinates while preserving the current
// elbow/knee bend direction. The returned target is reach-limited.
export function solveLimb(a,b,c,target){
 const sub=(x,y)=>x.map((v,i)=>v-y[i]),add=(x,y)=>x.map((v,i)=>v+y[i]),scale=(x,k)=>x.map(v=>v*k),dot=(x,y)=>x.reduce((sum,v,i)=>sum+v*y[i],0),len=x=>Math.hypot(...x);
 const l1=len(sub(b,a)),l2=len(sub(c,b)),delta=sub(target,a),dist=len(delta);
 if(Math.min(l1,l2,dist)<1e-7)return {joint:b,end:c};
 const u=scale(delta,1/dist),d=Math.max(Math.abs(l1-l2)+1e-5,Math.min(l1+l2-1e-5,dist));
 const along=(l1*l1-l2*l2+d*d)/(2*d);let bend=sub(sub(b,a),scale(u,dot(sub(b,a),u)));
 if(len(bend)<1e-6){const ref=Math.abs(u[1])<.8?[0,1,0]:[1,0,0];bend=sub(ref,scale(u,dot(ref,u)));}
 const joint=add(add(a,scale(u,along)),scale(bend,Math.sqrt(Math.max(0,l1*l1-along*along))/len(bend)));
 return {joint,end:add(a,scale(u,d))};
}
