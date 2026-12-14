import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const file=new URL('./assets/links-golfer.glb',import.meta.url);
const read=async location=>{
 const raw=await readFile(location);
 assert.equal(raw.subarray(0,4).toString(),'glTF');
 return {bytes:raw.length,json:JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString())};
};
function bindPose(json){
 const root=json.nodes.find(n=>n.name==='LINKS_GOLFER');
 assert.ok(root&&root.children.length===16);
 return Object.fromEntries(root.children.map(i=>json.nodes[i]).map(n=>[
  n.name, {translation:n.translation, rotation:n.rotation, scale:n.scale}
 ]));
}
const {bytes,json}=await read(file);
const binds=bindPose(json);
if(process.argv[2])assert.deepEqual(binds,bindPose((await read(process.argv[2])).json));
assert.deepEqual(Object.keys(binds).sort(),[
 'boot.L','boot.R','forearm.L','forearm.R','hand.L','hand.R','head','neck',
 'pelvis','shin.L','shin.R','thigh.L','thigh.R','torso','upper_arm.L','upper_arm.R'
]);
assert.ok(json.extensionsRequired.includes('KHR_draco_mesh_compression'));
const ivory=json.materials.find(m=>m.name==='Ivory powder coat');
assert.ok(ivory.normalTexture&&ivory.pbrMetallicRoughness.baseColorTexture&&ivory.pbrMetallicRoughness.metallicRoughnessTexture);
assert.ok(json.materials.some(m=>m.name==='Smoked visor'));
const meshNodes=json.nodes.filter(n=>n.mesh!==undefined);
const componentCount=meshNodes.reduce((a,n)=>a+(n.extras?.rigid_blender_components??0),0);
const triangles=json.meshes.reduce((sum,m)=>sum+m.primitives.reduce((t,p)=>t+json.accessors[p.indices].count/3,0),0);
assert.ok(meshNodes.length<=110&&componentCount>=300&&triangles<160000);
assert.ok(bytes<=1_600_000, 'Compressed, textured golfer should weigh no more than 1.6 MB');
console.log(JSON.stringify({bytes,triangles,meshNodes:meshNodes.length,componentCount,rigidPivots:Object.keys(binds).length,matchedBaseline:!!process.argv[2]},null,2));
