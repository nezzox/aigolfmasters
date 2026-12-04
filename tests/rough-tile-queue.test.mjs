import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoughTileQueue} from '../rough-tile-queue.mjs';

test('background tiles get their exact drawn terrain height on upload',()=>{
 const messages=[],worker={postMessage:m=>messages.push(m)};
 const queue=makeRoughTileQueue(()=>worker,()=>assert.fail('fallback was not needed'));
 queue.setHole({course:'old',hole:2,density:30,arid:false});
 queue.request(8,3);queue.request(8,3);
 assert.equal(messages.length,1);
 assert.equal(queue.peek(8,3),false);
 const data=new Float32Array([3,0,9,.2,.4,2]);
 worker.onmessage({data:{...messages[0],data}});
 assert.equal(queue.peek(8,3),true);
 assert.equal(queue.take(8,3,(x,z)=>x+z),data);
 assert.ok(Math.abs(data[1]-11.991)<.00001);
 assert.equal(queue.peek(8,3),false);
});
test('course switches reject stale worker results and moving views bound queue memory',()=>{
 const messages=[],worker={postMessage:m=>messages.push(m)};
 const queue=makeRoughTileQueue(()=>worker,()=>assert.fail('fallback was not needed'));
 queue.setHole({course:'old',hole:2});
 queue.request(1,1);
 queue.setHole({course:'new',hole:9});
 queue.request(1,1);
 worker.onmessage({data:{...messages[0],data:new Float32Array(0)}});
 assert.equal(queue.peek(1,1),false);
 worker.onmessage({data:{...messages[1],data:new Float32Array(0)}});
 assert.equal(queue.peek(1,1),true);
 queue.retain([]);
 assert.equal(queue.peek(1,1),false);
 for(let i=0;i<80;i++)queue.request(i,0);
 assert.equal(messages.length,22);
});
test('blocked workers fall back to the same synchronous tile source',()=>{
 const queue=makeRoughTileQueue(()=>{throw Error('blocked');},(x,z)=>[x,z]);
 queue.setHole({course:'old',hole:1});queue.request(2,3);
 assert(queue.peek(2,3));assert.deepEqual(queue.take(2,3),[2,3]);
});

test('two available workers share tile jobs rather than both computing each one',()=>{
 const channels=[];
 const queue=makeRoughTileQueue(()=>{const jobs=[];channels.push(jobs);return {postMessage:m=>jobs.push(m)};},()=>[],2);
 queue.setHole({course:'new',hole:9});
 for(let i=0;i<8;i++)assert(queue.request(i,i));
 assert.deepEqual(channels.map(c=>c.map(m=>m.x)),[[0,2,4,6],[1,3,5,7]]);
});
