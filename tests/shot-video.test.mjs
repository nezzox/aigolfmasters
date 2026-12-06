import test from 'node:test';
import assert from 'node:assert/strict';
import {replayVideoSize,shotVideoCapture} from '../shot-video.mjs';

test('shot video dimensions are even, capped, and preserve aspect ratio',()=>{
 assert.deepEqual(replayVideoSize(1920,1080),[960,540]);
 assert.deepEqual(replayVideoSize(5120,1440),[960,270]);
 assert.deepEqual(replayVideoSize(390,844),[248,540]);
 assert.deepEqual(replayVideoSize(121,101),[120,100]);
});

test('only the completed current shot becomes a downloadable replay',async t=>{
 let requests=0,stops=0;
 t.mock.method(globalThis,'setTimeout',()=>0);
 const mimetype='video/webm;codecs=vp8';
 class Recorder{
  static isTypeSupported(v){return v===mimetype;}
  constructor(_stream,options){this.mimeType=options.mimeType;}
  start(){this.state='recording';}
  stop(){
   this.state='inactive';
   queueMicrotask(()=>{
    this.ondataavailable({data:new Blob(['test'],{type:mimetype})});
    this.onstop();
   });
  }
 }
 const original=globalThis.MediaRecorder;
 globalThis.MediaRecorder=Recorder;
 t.after(()=>{if(original)globalThis.MediaRecorder=original;else delete globalThis.MediaRecorder;});
 const track={requestFrame(){requests++;},stop(){stops++;}};
 const stream={getVideoTracks:()=>[track],getTracks:()=>[track]};
 const context={drawImage(){}};
 const canvas={captureStream:()=>stream,getContext:()=>context};
 const source={ownerDocument:{createElement:()=>canvas},width:1920,height:1080,captureStream(){}};
 const replay=shotVideoCapture(source);
 const key={},info={scope:'solo',course:'test-course',hole:2,stroke:1};
 replay.start(key,info);
 replay.frame(key,1000);replay.frame(key,1010);replay.frame(key,1050);
 assert.equal(requests,2);assert.equal(replay.latest,null);
 replay.finish(key);await Promise.resolve();
 assert.equal(replay.latest.stroke,1);assert.equal(replay.latest.ext,'webm');
 assert.equal(replay.latest.name,'ai-golf-test-course-hole-2-shot-1.webm');
 assert.match(replay.latest.url,/^blob:/);
 const previous=replay.latest.url;
 replay.finish({});assert.equal(replay.latest.url,previous);
 const next={};
 replay.start(next,{...info,stroke:2});
 replay.frame(next,2000);replay.discardExcept(null);
 replay.finish(next);await Promise.resolve();
 assert.equal(replay.latest.url,previous);assert(stops>=2);
 const replacement={};
 replay.start(replacement,{...info,stroke:3});
 replay.frame(replacement,3000);replay.frame(replacement,3050);
 replay.finish(replacement);
 assert.equal(replay.latest.url,previous);
 await Promise.resolve();
 assert.equal(replay.latest.stroke,3);
 assert.notEqual(replay.latest.url,previous);
});
