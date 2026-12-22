import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
function model(name){
 const raw=gunzipSync(readFileSync(new URL('../public/assets/models/'+name+'.glb.gz',import.meta.url)));
 assert.equal(raw.toString('ascii',0,4),'glTF');assert.equal(raw.readUInt32LE(4),2);assert.equal(raw.readUInt32LE(8),raw.length);
 return JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
}
test('prototype includes independent wheels and authored paint',()=>{
 const d=model('prototype');for(const key of ['wheel_front','wheel_rear'])assert.ok(d.nodes.find(n=>n.name===key)?.children.length>=3);
 assert.ok(d.materials.some(m=>m.name==='Team paint'));assert.equal(d.images?.length??0,0);
});
test('rider preserves skin and authored stance without source branding textures',()=>{
 const d=model('rider');assert.ok(d.skins[0].joints.length>=90);assert.equal(d.animations.length,1);assert.ok(d.animations[0].samplers.some(s=>d.accessors[s.input].count===13));assert.equal(d.images?.length??0,0);
 assert.ok(d.materials.some(m=>m.name==='Helmet smoked visor'));
});

test('opponent LOD has rotating axles, frozen pose and <= 25% of full triangle count',()=>{
 const tri=d=>d.meshes.reduce((sum,m)=>sum+m.primitives.reduce((s,p)=>s+d.accessors[p.indices].count/3,0),0);
 const d=model('opponent');assert.ok(tri(d)<.25*(tri(model('prototype'))+tri(model('rider'))));
 assert.equal(d.skins?.length??0,0);for(const k of ['wheel_front','wheel_rear'])assert.ok(d.nodes.find(n=>n.name===k));
});

test('baked AI rider contains no armature helper geometry below the road or outside the rider silhouette',()=>{
 const d=model('opponent');
 for(const m of d.meshes)for(const p of m.primitives){
  const material=d.materials[p.material]?.name??'';
  if(!/Rider|Helmet|Hidden face/.test(material))continue;
  const a=d.accessors[p.attributes.POSITION];
  assert.ok(a.min[0]>-.60&&a.max[0]<.60,material+' exceeds rider width');
  assert.ok(a.min[1]>=0&&a.max[1]<1.8,material+' intersects road or exceeds rider height');
  assert.ok(a.min[2]>-.85&&a.max[2]<.85,material+' exceeds bike envelope');
 }
});
