import test from 'node:test';
import assert from 'node:assert/strict';
import {flightTreeEnvelope} from '../course-flight.mjs';
import {tagTreeFlex,TREE_FLEX_TAG,TREE_WIND_LIMIT,treeFlexGLSL} from '../vegetation.mjs';
import {createGrassMotion} from '../grass-motion.mjs';

const vertex=(x,y,z,kind=16)=>[x,y,z,0,1,.50,kind];
test('wind attributes follow exact render ownership even where two crowns occupy the same space',()=>{
 const mesh=vertex(1,0,1,14),start=mesh.length;
 mesh.push(...vertex(5,-.4,8,26),...vertex(7,6,9),...vertex(7,11,9));
 const first=flightTreeEnvelope(mesh,start,5,8),next=mesh.length;
 mesh.push(...vertex(7,0,8,26),...vertex(7,6,9),...vertex(7,9,10));
 const second=flightTreeEnvelope(mesh,next,7,8);
 mesh.push(...vertex(7,0,8,17));
 assert.deepEqual([first.firstVertex,first.endVertex,second.firstVertex,second.endVertex],[1,4,4,7]);
 assert.deepEqual([first.top,second.top],[11,9]);
 const original=new Float32Array(mesh.length/7*4);
 original[3]=.1;original[7*4+3]=.29;
 const attrs=tagTreeFlex(mesh,original,[first,second],()=>0);
 assert.equal(attrs,original);
 assert.equal(attrs[3],Math.fround(.1));assert.equal(attrs[7*4+3],Math.fround(.29));
 assert.deepEqual([...attrs.slice(4,8)],[5,8,0,TREE_FLEX_TAG],'bark base anchored');
 assert.equal(attrs[14],1,'highest part of canopy full displacement weight');
 assert.deepEqual([...attrs.slice(20,22)],[7,8],'same world position can belong to a different crown');
 assert(attrs[10]>0&&attrs[10]<attrs[22]);
});

test('motion stays below culling/shadow padding and receives the shared smoothed phase',()=>{
 assert(TREE_WIND_LIMIT>0&&Math.hypot(TREE_WIND_LIMIT,.076)<.32);
 assert.match(treeFlexGLSL,/3\.\*phase\.w/);
 const sample=createGrassMotion(),winds=[2,2,11,11,3,3];
 for(let i=0;i<winds.length;i++){
  const w=sample(i*25,winds[i],0),next=sample(i*25,winds[i],0);
  assert.equal(next,w,'duplicate frames preserve identical tree and grass state');
  assert(Number.isFinite(w.windX));
 }
 const before=[...sample(125,3,0).phase],away=sample(2e5,1,0);
 assert(away.phase.every((p,i)=>(p-before[i]+Math.PI*2)%(Math.PI*2)<1.20));
});
