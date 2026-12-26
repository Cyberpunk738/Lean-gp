import test from 'node:test';import assert from 'node:assert/strict';
import {createCourse,nearest} from '../src/course.js';import {trackScenery} from '../src/track-layout.js';
test('generated circuit scenery is repeatable and safety barriers clear the racing surface',()=>{
 for(const id of ['alder','oval','straight','skid']){
  const c=createCourse(id),a=trackScenery(c),b=trackScenery(c);assert.deepEqual(a,b);assert.ok(a.boxes.length>40&&a.trees.length>20);
  for(const box of a.boxes.filter(x=>x.material==='concrete'&&x.w===.4))assert.ok(nearest(c,box.x,box.z).distance>c.width/2+5.5);
  for(const tree of a.trees)assert.ok(nearest(c,tree.x,tree.z).distance>c.width/2+28);
 }
});
test('Alder pit garages have distinct fascia signs behind the safety corridor',()=>{
 const c=createCourse('alder'),s=trackScenery(c).signs.filter(x=>x.fascia);
 assert.ok(s.length>=6);assert.equal(new Set(s.map(x=>x.text)).size,s.length);
 assert.ok(s.every(x=>nearest(c,x.x,x.z).distance>c.width/2+12));
});
test('marshal shelters are safely behind the containment corridor',()=>{
 const c=createCourse('alder'),layout=trackScenery(c);
 const shelters=layout.boxes.filter(x=>x.material==='marshalBase');
 assert.ok(shelters.length>=3);assert.ok(shelters.every(x=>nearest(c,x.x,x.z).distance>c.width/2+11));
});
test('bevelled kerbs follow road height, have valid faces, and remain batched by paint',async()=>{
 const {kerbGeometry}=await import('../src/track-layout.js');
 const {roadAt}=await import('../src/course.js');
 for(const id of ['alder','oval']){
  const c=createCourse(id),g=kerbGeometry(c);
  for(const p of Object.values(g)){
   assert.ok(p.indices.length>100&&p.indices.length%3===0);
   assert.equal(p.uvs.length/2,p.positions.length/3);
   assert.ok(p.indices.every(i=>i>=0&&i<p.positions.length/3));
   for(let i=0;i<p.positions.length;i+=3){
    const [x,y,z]=p.positions.slice(i,i+3);
    const h=roadAt(c,x,z).height;
    assert.ok(y-h>=.007&&y-h<=.053);
   }
  }
 }
 assert.equal(kerbGeometry(createCourse('straight')).red.indices.length,0);
});
