import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

async function glb(name){
 const bytes=await readFile(new URL('../golf-render-lab/assets/'+name+'.glb',import.meta.url));
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 assert.equal(bytes.readUInt32LE(4),2);
 const n=bytes.readUInt32LE(12);
 const json=JSON.parse(bytes.toString('utf8',20,20+n));
 return {bytes:bytes.length,json};
}

test('Blender cel variant keeps the original prototypes and vertex colors with no larger asset payload',async()=>{
 const [native,cel]=await Promise.all([glb('course-vegetation'),glb('course-vegetation-cel')]);
 const nodes=m=>m.json.nodes.filter(n=>Number.isInteger(n.mesh));
 assert.deepEqual(nodes(cel).map(n=>n.name).sort(),nodes(native).map(n=>n.name).sort());
 for(const leaf of nodes(cel)){
  assert.match(leaf.name,/^Plant_(?:Coastal|Pine|Broadleaf|Palm|Shrub|Heath)_[01]_(?:Near|Far)$/);
  assert.ok(cel.json.meshes[leaf.mesh].primitives.every(p=>Number.isInteger(p.attributes.COLOR_0)));
 }
 assert.ok(cel.bytes<native.bytes);
});
