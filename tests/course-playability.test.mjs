import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as C from '../course.mjs';
import {simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
const skills={power:13,control:13,curve:12,spin:12},weather={side:0,tail:0,wet:.2};
const shot=(from,target,club)=>simulate({from,target,club,skills,weather,spin:0,curve:0,seed:0});

test('the 17th at Sawgrass requires carry over water, with a reachable island and legal relief',async()=>{
 const id='tpc-sawgrass-stadium';
 await C.loadCourse(id,{allowDraft:true,fetchFile});
 try{
  C.selectHole(17,id);
  const from=C.tee.slice(),pin=C.pin.slice();
  assert.equal(C.surface(pin[0],pin[1]-38),'water');
  const short=shot(from,[pin[0],pin[1]-38],starterClubs[0]);
  assert.equal(short.result,'water');
  assert.equal(short.events.at(-1)?.kind,'water');
  assert.deepEqual(short.end,from);
  assert.equal(C.surface(...short.landing),'water');
  const carry=shot(from,pin,starterClubs[8]); // stock 6-iron holds the island; shallow 3-wood releases long
  assert.equal(shot(from,pin,starterClubs[5]).result,'water');
  assert.equal(carry.result,'stopped');
  assert.equal(C.surface(...carry.landing),'green');
  assert.equal(C.surface(...carry.end),'green');
  assert(!carry.events.some(e=>e.kind==='water'));
 }finally{C.selectHole(1,C.OLD_COURSE_ID);}
});

test('a short sand wedge shot escapes real mapped sand on Oakmont 1',async()=>{
 const id='oakmont';
 await C.loadCourse(id,{allowDraft:true,fetchFile});
 try{
  C.selectHole(1,id);
  const from=[-16.175,436.892],target=[-4.175,436.892];
  assert.equal(C.surface(...from),'sand');
  const recovery=shot(from,target,starterClubs[3]);
  assert.equal(recovery.result,'stopped');
  assert.equal(C.surface(...recovery.end),'fairway');
  assert(recovery.frames.every(f=>[f.x,f.z,f.y].every(Number.isFinite)));
 }finally{C.selectHole(1,C.OLD_COURSE_ID);}
});
