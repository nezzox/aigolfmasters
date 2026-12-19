import assert from 'node:assert/strict';
import {ragnarokBounds,ragnarokMeshes,ragnarokPalette} from '../../../ragnarok-meshes.mjs';

assert.deepEqual(Object.keys(ragnarokMeshes).sort(),['basalt','cinder','fissure','obsidian','snag','stump']);
assert.equal(Object.keys(ragnarokBounds).length,6);
assert.deepEqual([...new Set(ragnarokPalette.map(m=>m[3]))],[21,23,45]);
for(const [r,g,b] of ragnarokPalette)assert([r,g,b].every(v=>v>=0&&v<=1&&Number.isFinite(v)));
let total=0;
for(const [key,[geometry,groups]] of Object.entries(ragnarokMeshes)){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 assert(geometry.length%3===0);
 for(const [i,v] of geometry.entries()){
  assert(Number.isInteger(v),key);
  lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);
 }
 assert.equal(lo[1],0,key);
 assert(Math.abs(lo[0]+hi[0])<=1&&Math.abs(lo[2]+hi[2])<=1,key);
 assert.deepEqual(ragnarokBounds[key],[...lo,...hi].map(x=>x*.001),key);
 let count=0,emissive=0;
 const keys=new Set();
 for(const [mat,index] of groups){
  assert(Number.isInteger(mat)&&ragnarokPalette[mat]&&!keys.has(mat),key);
  keys.add(mat);
  assert(index.length%3===0&&index.length>0,key);
  assert(index.every(x=>Number.isInteger(x)&&x>=0&&x<geometry.length/3),key);
  for(let i=0;i<index.length;i+=3){
   const [a,b,c]=index.slice(i,i+3).map(v=>geometry.slice(v*3,v*3+3));
   const u=b.map((v,j)=>v-a[j]),w=c.map((v,j)=>v-a[j]);
   const cross=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
   assert(cross.some(v=>v!==0),'degenerate tri in '+key);
  }
  count+=index.length/3;
  if(ragnarokPalette[mat][3]===45)emissive+=index.length/3;
 }
 assert.equal(emissive>0,key==='fissure');
 assert(count<=2600,key+' exceeds per-model budget');
 console.log(key,count,emissive?emissive+' emissive':'');
 total+=count;
}
assert(total<9000);
console.log('All six Blender asset envelopes verified; total '+total+' triangles.');
