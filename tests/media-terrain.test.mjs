import test from 'node:test';
import assert from 'node:assert/strict';
import {measuredHeight} from '../course-elevation.mjs';
import {tee,pin,height,burnZ} from '../course.mjs';
import {createGolfAudio} from '../audio.mjs';
import {recordings} from '../audio-samples.mjs';

test('measured links slope is downhill from tee, with a finite continuous grid',()=>{
 const a=measuredHeight(...tee), b=measuredHeight(...pin);
 assert(Math.abs(a)<.3);
 assert(b<a-1.6&&b>a-3.1);
 for(const x of [-96,-45,0,45,113])for(let z=-40;z<=410;z+=.5){
  const h=measuredHeight(x,z);
  assert(Number.isFinite(h)&&Math.abs(h-measuredHeight(x,z+.01))<.05);
 }
 assert(height(0,burnZ(0))<height(0,burnZ(0)-6));
});

test('recorded golf sounds are local MP3 data and unsupported audio is harmless',async()=>{
 for(const data of Object.values(recordings)){
  const b=Buffer.from(data,'base64');
  assert(b.length>1000&&b.subarray(0,3).toString()==='ID3');
 }
 const audio=createGolfAudio();
 await audio.unlock();audio.mute(true);audio.weather({tail:-3,wet:1});
 audio.cue('servo');audio.cue('whoosh');audio.shot('full');audio.impact('cup');
});
