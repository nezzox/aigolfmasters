import test from 'node:test';
import assert from 'node:assert/strict';
import {robotMotionCues,createGolfAudio} from '../audio.mjs';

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

test('wind and rain share a quarter-volume bus without changing robot and impact volume',async()=>{
 const original=globalThis.AudioContext,gains=[],bedNodes=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
 const node=props=>({...props,connect(target){this.target=target;},start(){},stop(){}});
 globalThis.AudioContext=class{
   sampleRate=20;currentTime=1;state='running';destination={};
   createGain(){const g=node({gain:param()});gains.push(g);return g;}
   createDynamicsCompressor(){return node({threshold:param(),ratio:param()});}
   createBiquadFilter(){return node({frequency:param(),Q:param()});}
   createBuffer(_,len){return {getChannelData:()=>new Float32Array(len)};}
   createBufferSource(){const n=node({});bedNodes.push(n);return n;}
   decodeAudioData(){return Promise.resolve({});}
 };
 try{
  const audio=createGolfAudio();
  audio.weather({side:10,rain:1});await audio.unlock();
  const [master,fx,amb,oldWind,rain,recordedWind]=gains;
  assert.equal(amb.gain.value,.52*.25);
  assert.equal(master.gain.value,.74);
  assert.equal(fx.gain.value,.85);
  assert.equal(fx.target,amb.target);
  for(const bus of [oldWind,rain,recordedWind])assert.equal(bus.target,amb);
  assert.equal(rain.gain.value,.24);
  assert.equal(recordedWind.gain.value,.63);
  assert.equal(bedNodes.length,3);
 }finally{
  if(original===undefined)delete globalThis.AudioContext;
  else globalThis.AudioContext=original;
 }
});
