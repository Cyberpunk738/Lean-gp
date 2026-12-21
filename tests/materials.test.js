import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import test from 'node:test';import assert from 'node:assert/strict';
const folder=new URL('../public/assets/materials/',import.meta.url);
test('nine scanned CC0 material files match their provenance manifest',()=>{
 const m=JSON.parse(readFileSync(new URL('manifest.json',folder),'utf8'));assert.equal(m.assets.length,9);
 const env=readFileSync(new URL(m.environment.file,folder));assert.equal(createHash('sha256').update(env).digest('hex'),m.environment.sha256);assert.equal(m.environment.license,'CC0-1.0');
 for(const a of m.assets){
  const f=readFileSync(new URL(a.file,folder));assert.equal(f.toString('ascii',0,4),'RIFF');assert.equal(f.toString('ascii',8,12),'WEBP');
  assert.equal(createHash('sha256').update(f).digest('hex'),a.sha256);assert.equal(a.license,'CC0-1.0');
 }
});
