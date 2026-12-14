import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const file=await readFile(new URL('./assets/pebble-7-cliffs.glb',import.meta.url));
assert.equal(file.toString('utf8',0,4),'glTF');
const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
const cliff=doc.nodes.find(node=>node.name==='Pebble7_Connected_Rock_Strata');
assert.ok(cliff, 'Blender export has the joined coastline');
const fescue=doc.nodes.find(node=>node.name==='Pebble7_Clifftop_Fescue');
assert.ok(fescue?.mesh>=0,'Blender export has rooted clifftop grass');
const pieces=doc.meshes[cliff.mesh].primitives;
let triangles=0;
for(const piece of pieces){
 assert.ok(piece.attributes.COLOR_0>=0,'baked wetness, rock strata and grass transition');
 const bounds=doc.accessors[piece.attributes.POSITION];
 assert.ok(bounds.min[0]<-135&&bounds.max[0]>-34,'covers the measured headland and cove');
 triangles+=doc.accessors[piece.indices].count/3;
}
assert.ok(triangles>=10000&&triangles<=95000,`coast triangle budget: ${triangles}`);
assert.ok(file.length<330000,`coast asset download budget: ${file.length}`);
console.log(`Connected coast: ${triangles} triangles; ${file.length} bytes.`);
