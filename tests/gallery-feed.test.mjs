import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryBatch} from '../gallery-feed.mjs';

test('3 to 5 distinct reactions per event, seed-matched and not duplicated inside a burst',()=>{
 const counts=new Set();
 for(let i=1;i<=180;i++){
  const event={type:'shot',result:'stopped',lie:'tee',loft:true,total:191,carry:170,rollout:21};
  const key='stroke:2:'+i,batch=galleryBatch('weekly',key,event);
  counts.add(batch.length);
  assert(batch.length>=3&&batch.length<=5);
  assert.equal(new Set(batch.map(x=>x.text)).size,batch.length);
  assert.equal(new Set(batch.map(x=>x.name)).size,batch.length);
  assert.deepEqual(batch,galleryBatch('weekly',key,event));
 }
 assert.deepEqual([...counts].sort(),[3,4,5]);
});
