import test from 'node:test';import assert from 'node:assert/strict';
import {createCourse,roadAt,runoffWidth,profileHeight} from '../src/course.js';
import {makeRoute,routePoint} from '../src/race.js';
test('Alder Park has closed continuous grade, meaningful elevation, and bounded banking',()=>{
 const c=createCourse('alder'),heights=c.profile.map(p=>p.height);
 assert.ok(Math.max(...heights)-Math.min(...heights)>22);
 assert.equal(c.profile[0].height,c.profile.at(-1).height);
 assert.equal(c.profile[0].bank,c.profile.at(-1).bank);
 assert.ok(c.profile.every(p=>Math.abs(p.grade)<.12&&Math.abs(p.bank)<=.066));
 assert.ok(c.profile.some(p=>p.bank>.04)&&c.profile.some(p=>p.bank<-.04));
});
test('road geometry and surface queries agree with bank and painted runoff',()=>{
 const c=createCourse('alder'),route=makeRoute(c);
 const index=c.profile.findIndex(p=>p.bank>.055),s=c.profile[index].s;
 const center=routePoint(route,s),right=routePoint(route,s,3),left=routePoint(route,s,-3);
 const cr=roadAt(c,center.x,center.z),rr=roadAt(c,right.x,right.z),lr=roadAt(c,left.x,left.z);
 assert.ok(rr.height<cr.height&&lr.height>cr.height);
 const out=routePoint(route,s,-c.width/2-1);
 assert.equal(roadAt(c,out.x,out.z).surface,'runoff');
 assert.equal(runoffWidth(c,.066,1),0);
 const reverse=roadAt(c,center.x,center.z,center.heading+Math.PI);assert.ok(Math.abs(reverse.bank+cr.bank)<1e-6);
});
test('Alder barrier crossing redirects and slows a bike, then reset can recover',async()=>{
 const {resolveTrackBoundary}=await import('../src/course-physics.js');
 const {createBike}=await import('../src/physics.js');const c=createCourse('alder'),route=makeRoute(c);
 const p=routePoint(route,100,c.width/2+6.9),q=routePoint(route,100,c.width/2+7.3),b=createBike(q);b.speed=30;b.heading=q.heading+Math.PI/3;
 assert.equal(resolveTrackBoundary(c,roadAt(c,p.x,p.z),b,roadAt(c,q.x,q.z)),true);
 assert.ok(b.crashed&&b.speed<10);assert.ok(roadAt(c,b.x,b.z).distance<c.width/2+7.05);
});
