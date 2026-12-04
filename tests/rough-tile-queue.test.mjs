import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoughTileQueue} from '../rough-tile-queue.mjs';

const data=()=>new Float32Array([3,0,9,.2,.4,2]);
const workerChannel=()=>{
 const jobs=[];
 const worker={postMessage:m=>jobs.push(m),reply(m,data){this.onmessage({data:{...m,data}});}};
 return {jobs,worker};
};
test('background tiles get their exact drawn terrain height outside upload',()=>{
 const {jobs,worker}=workerChannel(),tasks=[];
 let time=0,samples=0;
 const queue=makeRoughTileQueue(()=>worker,()=>assert.fail('fallback was not needed'),1,{
   schedule(fn){tasks.push(fn);return tasks.length;}, now:()=>time,
 });
 queue.setHole({course:'old',hole:2,density:30,arid:false},(x,z)=>{samples++;time+=.2;return x+z;});
 queue.request(8,3);queue.request(8,3);
 assert.equal(jobs.length,1);
 assert.equal(queue.peek(8,3),false);
 const src=new Float32Array(60*6);
 for(let i=0;i<src.length;i+=6)src.set(data(),i);
 worker.reply(jobs[0],src);
 assert.equal(samples,0,'worker result does not trigger a main-thread burst');
 assert.equal(queue.peek(8,3),false);
 tasks.shift()();
 assert.equal(samples,12);
 assert.equal(queue.peek(8,3),false);
 while(tasks.length)tasks.shift()();
 assert.equal(queue.peek(8,3),true);
 assert.equal(queue.take(8,3,()=>assert.fail('position already projected')),src);
 assert.ok(Math.abs(src[1]-11.991)<.00001);
 assert.ok(Math.abs(src.at(-5)-11.991)<.00001);
 assert.equal(queue.peek(8,3),false);
});
test('course switches reject stale results without queuing a backlog in the worker',()=>{
 const {jobs,worker}=workerChannel();
 const queue=makeRoughTileQueue(()=>worker,()=>assert.fail('fallback was not needed'));
 queue.setHole({course:'old',hole:2});
 queue.request(1,1);
 queue.setHole({course:'new',hole:9});
 queue.request(1,1);
 assert.equal(jobs.length,1);
 worker.reply(jobs[0],new Float32Array(0));
 assert.equal(queue.peek(1,1),false);
 assert.equal(jobs.length,2);
 worker.reply(jobs[1],new Float32Array(0));
 assert.equal(queue.peek(1,1),true);
 queue.retain([]);
 assert.equal(queue.peek(1,1),false);
 let accepted=0;
 for(let i=0;i<80;i++)if(queue.request(i,0))accepted++;
 assert.equal(accepted,20);
 assert.equal(jobs.length,3,'only one job is allowed inside the worker at a time');
});
test('moving camera discards old pending tiles and favors the nearest visible description',()=>{
 const {jobs,worker}=workerChannel();
 const queue=makeRoughTileQueue(()=>worker,()=>assert.fail('fallback was not needed'));
 queue.setHole({course:'old',hole:2});
 queue.request(1,1);queue.request(2,2);queue.request(3,3);
 queue.retain([{x:3,z:3},{x:2,z:2}]);
 worker.reply(jobs[0],data());
 assert.deepEqual(jobs.map(m=>m.x),[1,3]);
 assert.equal(queue.peek(1,1),false);
 queue.retain([{x:3,z:3},{x:4,z:4}]);queue.request(4,4);
 worker.reply(jobs[1],data());
 assert.deepEqual(jobs.map(m=>m.x),[1,3,4]);
 assert.equal(queue.peek(3,3),true);
});
test('blocked workers fall back during a scheduled slice when using a render height',()=>{
 const tasks=[];
 const queue=makeRoughTileQueue(()=>{throw Error('blocked');},(x,z)=>[x,z],1,{schedule(fn){tasks.push(fn);return tasks.length;}});
 queue.setHole({course:'old',hole:1},()=>1);assert(queue.request(2,3));
 assert.equal(queue.peek(2,3),false);
 tasks.shift()();
 assert.deepEqual(queue.take(2,3),[2,3]);
});
test('two available workers share a bounded backlog rather than computing duplicates',()=>{
 const channels=[],queue=makeRoughTileQueue(()=>{
  const channel=workerChannel();channels.push(channel);return channel.worker;
 },()=>[],2);
 queue.setHole({course:'new',hole:9});
 for(let i=0;i<8;i++)assert(queue.request(i,i));
 assert.deepEqual(channels.map(c=>c.jobs.map(m=>m.x)),[[0],[1]]);
 for(let i=0;i<8;i++){const {jobs,worker}=channels[i%2];worker.reply(jobs[Math.floor(i/2)],data());}
 assert.deepEqual(channels.map(c=>c.jobs.map(m=>m.x)),[[0,2,4,6],[1,3,5,7]]);
});
