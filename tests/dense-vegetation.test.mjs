import test from 'node:test';
import assert from 'node:assert/strict';
import {roughTile} from '../world-art.mjs';
import {baseGrassCount} from '../grass-motion.mjs';
import {understoryBeds,denseUnderstoryBeds} from '../vegetation.mjs';

const build=(lie,layers)=>roughTile(0,0,lie,(x,z)=>x+z,30,null,layers);

test('the original grass remains and two more nearby layers raise density to threefold',()=>{
 const mixed=(x,z)=>x<2?'green':z>10?'water':x>9?'fairway':x>7?'heavy':'rough';
 const original=build(mixed,1),dense=build(mixed,3),base=baseGrassCount(dense);
 assert.deepEqual(dense.slice(0,base*6),original);
 assert.ok(dense.length>original.length*2.85&&dense.length<original.length*3.15);
 const roots=new Set();
 for(let i=0;i<dense.length;i+=6){
   const [x,y,z,,seed]=dense.slice(i,i+6);
   assert.ok(x>=2.24&&x<=8.76&&z<=9.76);
   assert.ok(Math.abs(y-(x+z-.009))<.000003);
   assert.ok(seed<1===i<base*6);
   roots.add(x+':'+z);
 }
 assert.equal(roots.size,dense.length/6);
 assert.deepEqual(build(mixed,3),dense,'the extra tufts stay put across redraws');
 assert.equal(build(()=> 'green',3).length,0);
 assert.deepEqual(build(()=> 'desert',3),build(()=> 'desert',1),'natural desert waste remains sparse');
});
test('extra native beds preserve the original layer and never overwrite a protected footprint',()=>{
 const route=[[0,0],[0,200],[80,340]];
 const allowed=(x,z,r)=>x>r+15&&x<80-r&&z>r&&z<340-r;
 const base=understoryBeds(route,12422,8,allowed);
 const dense=denseUnderstoryBeds(route,12422,8,allowed);
 assert.deepEqual(dense.slice(0,base.length),base);
 assert.ok(dense.length>base.length*2.65&&dense.length<base.length*3.35);
 assert(dense.every(b=>allowed(b.x,b.z,b.w*1.35)));
 assert.deepEqual(denseUnderstoryBeds(route,12422,1,allowed),understoryBeds(route,12422,1,allowed));
});
