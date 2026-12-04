import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {simulate} from '../golf.mjs?v=bag2';
import {OLD_COURSE_ID,selectHole,tee} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';

test('a committed worker stroke is the same fully seeded trajectory as the synchronous fallback',async()=>{
 const url=new URL('../survey-forecast-worker.mjs',import.meta.url).href;
 const worker=new Worker(`
  const {parentPort,workerData}=require('node:worker_threads');
  globalThis.self={
   addEventListener(_type,fn){parentPort.on('message',data=>fn({data}));},
   postMessage(data){parentPort.postMessage(data);},
  };
  import(workerData).then(()=>parentPort.postMessage('ready'));
 `,{eval:true,workerData:url});
 try{
  assert.deepEqual(await once(worker,'message'),['ready']);
  selectHole(1,OLD_COURSE_ID);
  const spec={from:[...tee],target:[0,125],club:starterClubs[0],
   curve:9,spin:14,pace:1,skills:{power:13,control:13,curve:12,spin:12},
   weather:{side:4,tail:-2,wet:.2},seed:1319,liePenalty:true,
  };
  const pending=once(worker,'message');
  worker.postMessage({id:1,course:OLD_COURSE_ID,hole:1,kind:'committed',spec});
  assert.deepEqual(await pending,[{id:1,result:simulate(spec)}]);
 }finally{await worker.terminate();}
});
