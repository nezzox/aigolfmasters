import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin,height,surface} from '../course.mjs';
import {MOTION_FPS,MOTION_BALL_RADIUS,clubs,simulate} from '../golf.mjs';

const skills={power:20,control:15,curve:10,spin:5}, calm={side:0,tail:0,wet:0};
const play=(opts={})=>simulate({from:tee,target:[0,175],club:clubs[0],spin:0,curve:0,skills,weather:calm,...opts});
const gap=f=>f.y-height(f.x,f.z)-MOTION_BALL_RADIUS;
const planSpeed=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)*MOTION_FPS;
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
