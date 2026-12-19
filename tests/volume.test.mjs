import test from 'node:test';
import assert from 'node:assert/strict';
import {createGolfAudio,normalizeVolume} from '../audio.mjs';

test('stored master volume defaults to the previous level and is clamped',()=>{
 assert.deepEqual([undefined, null, NaN, '0', -1, 0, .37, 1, 1.5].map(normalizeVolume),[1,1,1,1,0,0,.37,1,1]);
});

const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
const node=()=>({connect(){},disconnect(){},start(){},stop(){},gain:param(),threshold:param(),ratio:param(),frequency:param(),Q:param()});
class MockAudioContext{
 static gains=[];
 constructor(){this.currentTime=1;this.sampleRate=1;this.state='running';this.destination={};}
 createGain(){const g=node();MockAudioContext.gains.push(g);return g;}
 createDynamicsCompressor(){return node();}
 createBufferSource(){return node();}
 createBiquadFilter(){return node();}
 createBuffer(_channels,size){return {getChannelData:()=>new Float32Array(size)};}
 decodeAudioData(){return Promise.reject(Error('Use the procedural fallback'));}
}
test('master level applies before audio starts, remains muted, and restores the chosen level',async t=>{
 const before=globalThis.AudioContext;globalThis.AudioContext=MockAudioContext;
 t.after(()=>{if(before===undefined)delete globalThis.AudioContext;else globalThis.AudioContext=before;});
 MockAudioContext.gains=[];
 const audio=createGolfAudio();
 audio.setVolume(.37);
 await audio.unlock();
 const master=MockAudioContext.gains[0].gain;
 assert.equal(master.value,.74*.37);
 audio.mute(true);assert.equal(master.value,0);
 audio.setVolume(.62);assert.equal(master.value,0);
 audio.mute(false);assert.equal(master.value,.74*.62);
 audio.setVolume(0);assert.equal(master.value,0);
 audio.setVolume(1);assert.equal(master.value,.74);
});

test('commentator uses the master slider and updates a line already playing',async t=>{
 class VoiceContext extends MockAudioContext{
  decodeAudioData(){return Promise.resolve({duration:1});}
 }
 const values={window:{AudioContext:VoiceContext},localStorage:{getItem:()=> 'on'},document:new EventTarget(),addEventListener:()=>{},
  fetch:async url=>({ok:true,json:async()=>({opening:[{id:'one',text:'Good shot.',start:0,duration:1}]}),arrayBuffer:async()=>new ArrayBuffer(16)})};
 const descriptors=Object.fromEntries(Object.keys(values).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 for(const [k,v] of Object.entries(values))Object.defineProperty(globalThis,k,{configurable:true,value:v});
 t.after(()=>{for(const [k,d] of Object.entries(descriptors))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];});
 const {makeCommentary}=await import('../golf-render-lab/commentary-audio.mjs');
 const button=Object.assign(new EventTarget(),{setAttribute(){}}),caption={hidden:true};
 const voice=makeCommentary(button,caption);voice.setVolume(.4);voice.unlock();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(voice.play('opening'),true);
 t.after(()=>voice.stop());
 const gain=MockAudioContext.gains.at(-1).gain;
 assert.equal(gain.value,.59*.4);
 voice.setVolume(0);assert.equal(gain.value,0);assert.equal(caption.textContent,'Good shot.');
 voice.setVolume(1);assert.equal(gain.value,.59);
});
