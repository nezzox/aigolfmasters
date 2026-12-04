import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin} from '../course.mjs';
import {clubs,simulate,maxCarry,CUP_RADIUS,PHYSICAL_BALL_RADIUS,cupCaptureRadius} from '../golf.mjs';

const calm={side:0,tail:0,wet:0},starter={power:13,control:13,curve:12,spin:12};
const putter=clubs.at(-1),driver=clubs[0];
const putt=(from,target,opts={})=>simulate({from,target,club:putter,spin:0,curve:0,skills:starter,weather:calm,...opts});

test('balanced starter driver is meaningfully short and all-in power pays off',()=>{
 const balanced=maxCarry(tee,driver,starter,calm);
 const allIn=maxCarry(tee,driver,{...starter,power:50},calm);
 const trained=maxCarry(tee,driver,{...starter,power:150},calm);
 assert(balanced>=138&&balanced<=150);
 assert(allIn>balanced+12);
 assert(trained>balanced+53);
 assert(maxCarry(tee,driver,{...starter,power:200},calm)<=driver.carry);
});

test('control meaningfully tightens seeded club dispersion, with no bias added to the preview',()=>{
 const target=[0,125],base={from:tee,target,club:driver,spin:0,curve:0,weather:calm};
 const start=[],trained=[];
 for(let seed=1;seed<=64;seed++){
  start.push(simulate({...base,seed,skills:starter}).landing);
  trained.push(simulate({...base,seed,skills:{...starter,control:190}}).landing);
 }
 const mean=a=>a.reduce((n,[x,z])=>n+Math.hypot(x-target[0],z-target[1]),0)/a.length;
 assert(mean(start)>6);
 assert(mean(trained)<mean(start)/3);
 assert.deepEqual(simulate({...base,skills:starter}).landing,target);
});

test('cup is 108 mm and effective center clearance shrinks with pace',()=>{
 assert.equal(CUP_RADIUS,.054);
 assert.equal(PHYSICAL_BALL_RADIUS,.02135);
 assert.equal(cupCaptureRadius(0),CUP_RADIUS-PHYSICAL_BALL_RADIUS);
 assert(cupCaptureRadius(.95)<cupCaptureRadius(.45));
 assert.equal(cupCaptureRadius(1.45),0);
});

test('a centered over-hit putt rolls past rather than falling into the cup',()=>{
 const from=[pin[0]-.36,pin[1]],target=[pin[0]+4,pin[1]];
 const s=putt(from,target);
 assert.equal(s.result,'stopped');
 assert(s.end[0]>pin[0]+2);
 assert(s.frames.some(f=>Math.hypot(f.x-pin[0],f.z-pin[1])<.034));
});

test('putt target is flat-distance intent; slope and pace change actual rollout',()=>{
 const south=[pin[0],pin[1]-5], north=[pin[0],pin[1]+5];
 const a=putt(south,pin), b=putt(north,pin), harder=putt(south,pin,{pace:1.32});
 assert.equal(a.result,'stopped');
 assert(a.end[1]<pin[1]-.50,'uphill center aim finishes short');
 assert(b.end[1]<pin[1]-.45,'downhill center aim rolls long or breaks offline');
 assert(harder.end[1]>a.end[1]+.65);
});

test('well-aimed tap-ins keep their reliability without a wide capture magnet',()=>{
 for(let seed=1;seed<=16;seed++){
  const from=[pin[0],pin[1]-.33];
  assert.equal(putt(from,pin,{seed}).result,'holed',String(seed));
 }
 const miss=putt([pin[0],pin[1]-.33],[pin[0]+.10,pin[1]+.03]);
 assert.equal(miss.result,'stopped');
});

test('reading the green and aiming uphill can hole a putt that pin aiming misses',()=>{
 const from=[2,353];
 assert.equal(putt(from,pin).result,'stopped');
 const read=putt(from,[7.15,353.31]);
 assert.equal(read.result,'holed');
 assert(read.events.find(e=>e.kind==='cup').speed<.65);
});

test('ball settling slowly over the opening drops instead of showing as a lie',()=>{
 const settled=putt([6.934,352.984],[6.95,353]);
 assert.equal(settled.result,'holed');
 assert.equal(settled.events.find(e=>e.kind==='cup').speed,0);
 assert.deepEqual(settled.end,pin);
});

test('slow putt stopping inside the visible rim tips into the hole',()=>{
 const s=putt([pin[0]-.6,pin[1]-.3],pin);
 const drop=s.events.find(e=>e.kind==='cup');
 assert.equal(s.result,'holed');
 assert.equal(drop.speed,0);
 const edge=s.frames[drop.frame];
 const off=Math.hypot(edge.x-pin[0],edge.z-pin[1]);
 assert(off>cupCaptureRadius(0),'ball is not vertically clear of the inner lip');
 assert(off<CUP_RADIUS,'contact point is inside the physical rim');
 assert.deepEqual(s.end,pin);
 assert(s.frames.at(-1).y<s.frames[drop.frame].y);
});

test('a ball resting outside the rim stays on the green even if its silhouette overlaps the hole',()=>{
 const from=[pin[0]+CUP_RADIUS+.003,pin[1]],s=putt(from,from);
 assert.equal(s.result,'stopped');
 assert.deepEqual(s.end,from);
 assert.equal(s.events.some(e=>e.kind==='cup'),false);
});
