import test from 'node:test';
import assert from 'node:assert/strict';
import {robotMotionCues} from '../audio.mjs';

test('servo events follow the pickup, grip, drive and follow-through in order',()=>{
 const pickup=[];
 for(let i=1;i<=200;i++)pickup.push(...robotMotionCues('pickup',(i-1)/200,i/200).map(x=>x.kind));
 assert.deepEqual(pickup,['step','step','reach','grip','lift','step','step','settle']);
 const full=[],putt=[];
 for(let i=1;i<=200;i++){
  full.push(...robotMotionCues('full',(i-1)/200,i/200));
  putt.push(...robotMotionCues('putt',(i-1)/200,i/200));
 }
 assert.deepEqual(full.map(x=>x.kind),['reach','lift','drive','settle']);
 assert.deepEqual(putt.map(x=>x.kind),['reach','drive','settle']);
 assert(Math.max(...putt.map(x=>x.strength))<.4);
});
test('idle poses, background skips and paused frames do not create a burst of old sounds',()=>{
 assert.deepEqual(robotMotionCues('idle',0,1),[]);
 assert.deepEqual(robotMotionCues('pickup',.5,.5),[]);
 assert.deepEqual(robotMotionCues('pickup',.01,.57).map(x=>x.kind),['grip','lift']);
});
