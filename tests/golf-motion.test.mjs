import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {tee,pin,height,surface,loadCourse,selectHole} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';
import {MOTION_FPS,MOTION_BALL_RADIUS,clubs,simulate,shotTimelineIndex} from '../golf.mjs';

const skills={power:20,control:15,curve:10,spin:5}, calm={side:0,tail:0,wet:0};
const play=(opts={})=>simulate({from:tee,target:[0,175],club:clubs[0],spin:0,curve:0,skills,weather:calm,...opts});
const gap=f=>f.y-height(f.x,f.z)-MOTION_BALL_RADIUS;
const planSpeed=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)*MOTION_FPS/Math.abs(a.time-b.time);
const impacts=s=>s.events.filter(e=>e.kind==='impact');

test('dry strike has decaying hops and the ball never tunnels into dry fields',()=>{
 const s=play(), hits=impacts(s);
 assert(hits.length>=2&&hits.length<=4);
 assert.deepEqual(s.landing,[s.frames[hits[0].frame].x,s.frames[hits[0].frame].z]);
 const hops=hits.slice(1).map((hit,i)=>Math.max(...s.frames.slice(hits[i].frame,hit.frame+1).map(gap)));
 assert(hops[0]>.2);
 assert(hops.every((hop,i)=>i===0||hop<hops[i-1]*.65));
 assert(s.frames.every(f=>gap(f)>=-1e-8));
 assert.equal(s.frames.at(-1).phase,'rest');
});

test('landing reduces forward speed without a late bounce-to-roll boost',()=>{
 const s=play({curve:40}), hits=impacts(s);
 const i=hits[0].frame;
 const inSpeed=planSpeed(s.frames[i-1],s.frames[i]), outSpeed=planSpeed(s.frames[i],s.frames[i+1]);
 assert(inSpeed>outSpeed&&outSpeed>1);
 const r=s.frames.findIndex((f,j)=>j>i&&f.phase==='roll');
 assert(r>i+3);
 for(let j=r+2;j<s.frames.length-1;j++){
  const speed=planSpeed(s.frames[j-1],s.frames[j]);
  const next=planSpeed(s.frames[j],s.frames[j+1]);
  assert(next-speed<.17,'roll cannot noticeably reaccelerate here');
 }
});

test('wet turf keeps airborne carry; both wet turf and backspin check on landing',()=>{
 const dry=play(),wet=play({weather:{...calm,wet:1}}),spin=play({spin:100});
 assert.deepEqual(wet.landing,dry.landing);
 assert(spin.landing[1]>dry.landing[1]+1);
 assert(wet.end[1]<dry.end[1]-2);
 assert(spin.end[1]-spin.landing[1]<dry.end[1]-dry.landing[1]-2);
 assert(impacts(wet)[1].frame-impacts(wet)[0].frame<impacts(dry)[1].frame-impacts(dry)[0].frame);
});

test('missed putt stays on the grass and slows all the way to rest',()=>{
 const s=play({from:[pin[0]-3,pin[1]-4],target:[pin[0]+1,pin[1]-4],club:clubs.at(-1)});
 assert.equal(s.result,'stopped');
 assert.equal(s.events.length,0);
 assert(s.frames.every(f=>Math.abs(gap(f))<1e-8));
 const l=s.frames.length;
 assert(planSpeed(s.frames[0],s.frames[1])>2);
 assert(planSpeed(s.frames[l-2],s.frames[l-1])<.2);
});

test('capture at the cup is continuous and ends below ground in a dedicated frame phase',()=>{
 const s=play({from:[pin[0],pin[1]-3],target:[pin[0],pin[1]+1],club:clubs.at(-1)});
 assert.equal(s.result,'holed');
 assert.deepEqual(s.end,pin);
 const e=s.events.find(e=>e.kind==='cup');
 assert(e&&e.frame>5);
 assert.equal(s.frames[e.frame].phase,'cup');
 const path=s.frames.slice(e.frame-1);
 assert(path.length>7);
 for(let i=1;i<path.length;i++){
  const d=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y,path[i].z-path[i-1].z);
  assert(d<.13,'sinking cannot teleport the ball');
  if(i>1)assert(path[i].y<=path[i-1].y+1e-6);
 }
 assert(s.frames.at(-1).y<height(...pin)-.10);
 assert.equal(surface(...s.end),'green');
});

test('a centered green putt at slightly eager pace can drop, not a blasted or off-line putt',()=>{
 const from=[pin[0],pin[1]-3],club=clubs.at(-1);
 const centered=play({from,target:[pin[0],pin[1]+1.85],club});
 assert.equal(centered.result,'holed');
 assert(centered.events.find(e=>e.kind==='cup').speed>1.45);
 assert.notEqual(play({from,target:[pin[0],pin[1]+2.4],club}).result,'holed');
 assert.notEqual(play({from,target:[pin[0]+.18,pin[1]+1.85],club}).result,'holed');
});

test('sub-frame contact keeps speed continuous in the actual replay timeline',()=>{
 // Aim explicitly at the three-hop patch, independent of maximum tee range.
 const s=play({target:[0,149],spin:-100}),hits=impacts(s);
 assert(hits.length>=3);
 assert(s.frames.every((f,i)=>i===0?f.time===0:f.time>s.frames[i-1].time&&f.time<=s.frames[i-1].time+1));
 const fractional=hits.slice(1).map(h=>h.frame).filter(i=>s.frames[i].time-s.frames[i-1].time<.4);
 assert(fractional.length>=1);
 for(const i of fractional){
   const f=s.frames[i],before=s.frames[i-1],after=s.frames[i+1];
   const p=planSpeed(before,f),q=planSpeed(f,after);
   assert(p>q&&q>1,'braking survives interpolation through a short touchdown tick');
   assert.equal(shotTimelineIndex(s.frames,f.time),i);
   assert(Math.abs(shotTimelineIndex(s.frames,(f.time+before.time)*.5)-(i-.5))<1e-10);
 }
 assert.equal(shotTimelineIndex(s.frames,s.frames.at(-1).time+5),s.frames.length-1);
 assert.equal(shotTimelineIndex([{}, {}, {}],1.6),1.6,'archived untimed frames still use their original indices');
});

test('a steep pitch checks with a low first hop; a driver skips longer on firm fairway',()=>{
 const from=[pin[0],pin[1]-45],target=pin,club=clubs[2];
 const pitch=play({from,target,club}),bite=play({from,target,club,spin:100}),drive=play();
 const peak=s=>Math.max(...s.frames.filter(f=>f.phase==='bounce').map(gap));
 const run=s=>Math.hypot(s.end[0]-s.landing[0],s.end[1]-s.landing[1]);
 assert.equal(impacts(pitch)[0].surface,'green');
 assert(peak(pitch)>.1&&peak(pitch)<.36);
 assert(peak(drive)>peak(pitch)+.12&&peak(drive)<1.65);
 assert(run(pitch)>.4&&run(pitch)<6);
 assert(run(bite)<run(pitch)-.25);
 assert(run(drive)>18&&run(drive)<36);
});

test('a direct zero-motion request stays at the ball without creating a bounce',()=>{
 for(const club of [clubs[0],clubs.at(-1)]){
  const from=[pin[0]+2,pin[1]+1],s=play({from,target:from,club});
  assert.equal(s.result,'stopped');
  assert.deepEqual(s.end,from);
  assert.deepEqual(s.landing,from);
  assert.deepEqual(s.events,[]);
  assert.equal(s.frames.length,2);
  assert(s.frames.every(f=>f.x===from[0]&&f.z===from[1]));
 }
});

test('Valderrama 8: clipping the stepped tee on the way up cannot re-launch a driver',async()=>{
 const id='valderrama';
 await loadCourse(id,{fetchFile:async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))})});
 try{
   selectHole(8,id);
   const from=[...tee],target=[2,10+(pin[1]-10)*.67];
   const s=simulate({from,target,club:starterClubs[0],
     skills:{power:13,control:13,curve:12,spin:12},weather:{side:1.6,tail:-1,wet:.6},
     seed:8,spin:-50,curve:0});
   const first=impacts(s)[0];
   assert.equal(first.surface,'tee');
   assert(s.frames[first.frame].time<5);
   assert(Math.hypot(s.landing[0]-from[0],s.landing[1]-from[1])<4);
   assert(!s.frames.slice(first.frame+1).some(f=>f.phase==='bounce'));
   assert(Math.hypot(s.end[0]-s.landing[0],s.end[1]-s.landing[1])<20);
 }finally{selectHole(1);}
});
