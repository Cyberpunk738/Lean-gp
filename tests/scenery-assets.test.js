import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const dir=new URL('../public/assets/scenery/',import.meta.url);
test('licensed scenery exports match recorded hashes and stay under 800KB',()=>{
 const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir)));
 let total=0;
 for(const [name,hash] of Object.entries({...manifest.files,...manifest.photographicSky.files})){
   const data=readFileSync(new URL(name,dir));total+=data.length;
   assert.equal(createHash('sha256').update(data).digest('hex'),hash);
   if(name.endsWith('.webp')){assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');}
 }
 assert.ok(total<800000);assert.equal(manifest.license,'CC0-1.0');assert.equal(manifest.photographicSky.license,'CC0-1.0');
});
