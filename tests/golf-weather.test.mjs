import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin,height} from '../course.mjs';
import {clubs,simulate} from '../golf.mjs';
import {weatherAt,weatherForHole,windRead} from '../weather.mjs';

const calm={side:0,tail:0,wet:0};
const skills={power:13,control:13,curve:12,spin:12};
const hit=(opts={})=>simulate({from:tee,target:[0,125],club:clubs[0],spin:0,curve:0,skills,weather:calm,...opts});
const loft=s=>Math.max(...s.frames.filter(f=>f.phase==='air').map(f=>f.y-height(f.x,f.z)));
const carry=s=>Math.hypot(s.landing[0]-tee[0],s.landing[1]-tee[1]);
const rollout=s=>Math.hypot(s.end[0]-s.landing[0],s.end[1]-s.landing[1]);

test('same round produces repeatable, gradual and changing coastal weather',()=>{
 const samples=Array.from({length:361},(_,i)=>weatherAt(13854,i));
 assert.deepEqual(samples[41],weatherAt(13854,41));
 assert.notDeepEqual(samples[41],weatherAt(9821,41));
 assert(samples.some(w=>w.rain>.7)&&samples.some(w=>w.rain<.05));
 assert(samples.some(w=>w.wet>.7)&&samples.some(w=>w.wet<.2));
 assert(samples.some((w,i)=>w.rain===0&&w.wet>.35&&samples[i-25]?.rain>.12),'wet turf persists after the rain has cleared');
 assert(samples.every(w=>Math.hypot(w.side,w.tail)>=2-1e-9&&Math.hypot(w.side,w.tail)<=12.1));
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i];
  assert(Math.hypot(a.side-b.side,a.tail-b.tail)<1);
  assert(Math.abs(a.wet-b.wet)<.16);
 }
 assert.equal(windRead({side:5,tail:0}).arrow,'→');
 assert.equal(windRead({side:0,tail:-5}).arrow,'↓');
});

test('fewer showers leave remaining rain and its wind and wetness unchanged',()=>{
 // This v77 shower stays; the one at seed 1 in the same window is skipped.
 const retained=weatherAt(13854,160);
 for(const [key,value] of Object.entries({
  side:3.426201425712604,tail:6.619715355381384,gust:-.23268168796370414,
  rain:.9184102313779294,wet:.9184102313779294,
 }))assert(Math.abs(retained[key]-value)<1e-10,key);
 const skipped=weatherAt(1,135);
 assert.equal(skipped.rain,0);
 assert.equal(skipped.wet,0);
 assert(Math.abs(skipped.gust-.29766550281530024)<1e-10);
});

test('dry play dominates a representative tournament while some rounds still get a shower',()=>{
 let total=0,rain=0,dry=0;
 for(let i=1;i<=128;i++){
  const seed=i*7907%1000000;
  let previous=weatherAt(seed,0);
  assert(previous.rain===0&&previous.wet===0,'round starts with a dry tee');
  for(let t=2;t<=1200;t+=2){
    const w=weatherAt(seed,t);
    rain+=Number(w.rain>.12);dry+=Number(w.rain<=.12&&w.wet<=.35);total++;
    assert(Math.abs(previous.rain-w.rain)<.23,'new weather windows fade rather than popping');
    assert(Math.abs(previous.wet-w.wet)<.14);
    previous=w;
  }
 }
 assert(rain/total>.09&&rain/total<.13,'rain is rarer but remains part of play');
 assert(dry/total>.82);
 const dryRound=Array.from({length:361},(_,i)=>weatherAt(9821,i));
 assert(dryRound.every(w=>w.rain===0),'some casual rounds stay dry throughout');
});

test('headwinds shorten carry, tailwinds extend it and crosswind actually bends flight',()=>{
 const neutral=hit(),head=hit({weather:{...calm,tail:-7}}),tail=hit({weather:{...calm,tail:7}});
 assert(carry(head)<carry(neutral)-4);
 assert(carry(tail)>carry(neutral)+4);
 const left=hit({weather:{...calm,side:-7}}),right=hit({weather:{...calm,side:7}});
 assert(left.landing[0]<neutral.landing[0]-4&&right.landing[0]>neutral.landing[0]+4);
 assert(right.frames[Math.floor(right.frames.length*.3)].x>1.3);
 // Test reversed wind with a normal club choice from the fairway.
 const reversed=hit({from:[0,180],target:[0,100],club:clubs[1],weather:{...calm,tail:7}});
 assert(reversed.landing[1]>104,'the same northbound wind is now a headwind');
});

test('backspin climbs higher, stays up longer and checks sooner than topspin',()=>{
 const back=hit({spin:100}),top=hit({spin:-100}),neutral=hit();
 assert(loft(back)>loft(neutral)+.55&&loft(top)<loft(neutral)-.55);
 assert(back.frames.findIndex(f=>f.phase==='contact')>top.frames.findIndex(f=>f.phase==='contact')+10);
 assert(rollout(back)<rollout(top)-4);
 const trained=hit({spin:100,skills:{...skills,spin:200}});
 assert(loft(trained)>loft(back)+1);
});

test('wind does not push a putt but wetness reduces rolling distance',()=>{
 const f=[pin[0]-3,pin[1]-4],t=[pin[0]+2,pin[1]-4];
 const putt=w=>hit({from:f,target:t,club:clubs.at(-1),weather:w});
 assert.deepEqual(putt(calm),putt({side:9,tail:-5,wet:0}));
 // Same planned putt is nudged shorter by a wet surface.
 assert(putt({...calm,wet:1}).end[0]<putt(calm).end[0]-.1);
});

test('a single geographic wind follows course orientation between holes',async ()=>{
 const {windOnHole}=await import('../weather.mjs');
 const north={side:0,tail:8,wet:.2};
 const east=windOnHole(north,90),south=windOnHole(north,180),west=windOnHole(north,270);
 assert(Math.abs(east.tail)<1e-10);assert.equal(east.side,-8);
 assert(Math.abs(south.side)<1e-10);assert.equal(south.tail,-8);
 assert(Math.abs(west.tail)<1e-10);assert.equal(west.side,8);
 assert.equal(east.wet,.2);
});

test('wind arrow angles use map x right and z up regardless of hole rotation',async()=>{
 const {windOnHole}=await import('../weather.mjs');
 const north={side:0,tail:5};
 assert.equal(windRead(north).angle,0);
 assert.equal(windRead({side:5,tail:0}).angle,90);
 assert.equal(windRead({side:0,tail:-5}).angle,180);
 assert.equal(windRead(windOnHole(north,90)).angle,270);
 assert.equal(windRead({side:3,tail:-3}).direction,'bottom right');
 assert.equal(windRead({side:0,tail:0}).speed,0);
});

test('a resumed hole reconstructs its exact snapshot rather than sampling resume elapsed time',()=>{
 const seed=13854,bearing=274.2;
 const played=weatherForHole(seed,83_300,bearing);
 const checkpoint=JSON.parse(JSON.stringify({season:seed,elapsed:271_000,weather:played}));
 const restored=weatherForHole(checkpoint.season,checkpoint.elapsed,bearing,checkpoint.weather);
 assert.deepEqual(restored,played);
 assert.notStrictEqual(restored,played);
 assert.notDeepEqual(restored,weatherForHole(seed,checkpoint.elapsed,312));
 assert.notDeepEqual(played,weatherForHole(seed,checkpoint.elapsed,bearing),'a legacy save samples its current persisted round time');
 assert.deepEqual(weatherForHole(seed,checkpoint.elapsed,bearing,{...played,wet:'0.3'}),
  weatherForHole(seed,checkpoint.elapsed,bearing),'an invalid optional weather field does not lose a legacy checkpoint');
});

test('seeded opening holes are usually dry but can start with active rain and wet turf',()=>{
 const starts=Array.from({length:512},(_,seed)=>weatherForHole(seed,0,274.2));
 const rain=starts.filter(w=>w.rain>.12).length/starts.length;
 assert(rain>.07&&rain<.13);
 assert(starts.some(w=>w.rain<.05&&w.wet>.35));
 assert.deepEqual(starts[37],weatherForHole(37,0,274.2));
 assert.notDeepEqual(weatherForHole(37,0,274.2),weatherForHole(37,25_000,274.2));
});
