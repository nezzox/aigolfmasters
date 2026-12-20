import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin,selectHole,surface} from '../course.mjs';
import {clubs,maxCarry,simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {forecastShot,shotRingRadius} from '../shot-forecast.mjs';

const calm={side:0,tail:0,wet:0};
const skills={power:20,control:15,curve:10,spin:5};
const forecast=(spec,options={})=>forecastShot({curve:0,spin:0,pace:1,skills,weather:calm,...spec},{budgetMs:250,...options});

test('long-shot forecast is reproducible and independent of the actual shot seed',async()=>{
 selectHole(1);
 const spec={from:tee,target:[0,110],club:clubs[0]};
 const a=await forecast({...spec,seed:290}),b=await forecast({...spec,seed:920});
 assert.deepEqual(a,b);
 assert.equal(a.kind,'landing');
 assert.equal(a.tolerance,5);
 assert.equal(a.samples,96);
 assert(a.hits>0&&a.hits<a.samples);
 assert.equal(a.low,a.chance);assert.equal(a.high,a.chance);
 assert.equal(a.cupChance,null);
});

test('shot execution gets less dispersed as control increases on neutral air shots',async()=>{
 for(const hole of [1,2,7,18]){
  selectHole(hole);
  const spec={from:tee,target:[tee[0],tee[1]+100],club:clubs[0]};
  const results=[];
  for(const control of [0,50,100,150,200]){
   results.push((await forecast({...spec,skills:{...skills,control}})).chance);
  }
  assert(results.every((n,i)=>i===0||n>=results[i-1]),`hole ${hole}: ${results}`);
  assert(results[2]>results[0]+25,`hole ${hole}: ${results}`);
 }
});

test('forecast factors in carry limits, hazards, lie and prevailing crosswind',async()=>{
 selectHole(1);
 const spec={from:tee,target:[0,240],club:clubs[0],skills:{...skills,control:175,power:0}};
 const weak=await forecast(spec),strong=await forecast({...spec,skills:{...spec.skills,power:160}});
 assert(weak.chance<strong.chance);
 assert.equal(strong.kind,'landing');
 const fairway=await forecast({from:[12,168],target:[12,238],club:clubs[1]});
 const rough=await forecast({from:[-48,168],target:[-48,238],club:clubs[1]});
 const crosswind=await forecast({from:[12,168],target:[12,238],club:clubs[1],weather:{...calm,side:10}});
 assert.equal(surface(-48,168),'heavy');
 assert(fairway.chance>rough.chance);
 assert(fairway.chance>crosswind.chance);
 const water=await forecast({from:[0,270],target:[0,334],club:clubs[2],skills:{...skills,control:200}});
 assert.equal(water.hits,0);
 assert.equal(water.high,0); // Every legal draw was enumerated.
});

test('putt forecast counts actual drops, uses pace and separately estimates intentional leaves',async()=>{
 selectHole(1);
 const spec={from:[pin[0],pin[1]-3],target:pin,club:clubs[4]};
 const slow=await forecast(spec),normal=await forecast({...spec,pace:1.3});
 assert.equal(slow.kind,'cup');
 assert.equal(slow.tolerance,null);
 assert(normal.cupChance>slow.cupChance);
 assert.equal(normal.cupChance,normal.chance);
 const leave=await forecast({...spec,target:[pin[0]+.4,pin[1]],pace:1.3});
 assert.equal(leave.kind,'leave');
 assert(leave.tolerance>=.10);
 assert(leave.cupChance>=0&&leave.cupChance<=100);
});

test('foreground remains usable between batches and stale results are discarded',async()=>{
 selectHole(1);
 const spec={from:tee,target:[0,110],club:clubs[0]};
 const controller=new AbortController();
 const canceled=forecast(spec,{signal:controller.signal,budgetMs:0});
 controller.abort();
 await assert.rejects(canceled,{name:'AbortError'});
 const moved=forecast(spec,{hole:1,budgetMs:0});
 selectHole(2);
 await assert.rejects(moved,{name:'AbortError'});
 assert.equal((await forecast({from:tee,target:[0,110],club:clubs[0]},{hole:2})).samples,96);
});

test('rejects invalid budgets and no target',async()=>{
 selectHole(1);
 await assert.rejects(forecast({from:tee,target:[0,110],club:clubs[0]},{samples:NaN}),RangeError);
 await assert.rejects(forecast({from:tee,target:tee,club:clubs[0]}),RangeError);
});

test('ring uses the measured outer radius, not an inverse score',()=>{
 assert.equal(shotRingRadius([80,4,0,10,7]),80);
 assert.equal(shotRingRadius([0,0,0,0,1]),1);
 assert.equal(shotRingRadius([]),null);
});

test('the finish ring responds to Control and follows the blue stopping point in a strong crosswind',async()=>{
 selectHole(1);
 const shorter=starterClubs.find(c=>c.slot==='iron-7');
 const reach=maxCarry(tee,shorter,skills,calm),target=[tee[0],tee[1]+reach];
 const spec={from:tee,target,club:shorter};
 const weak=await forecast(spec),high=await forecast({...spec,skills:{...skills,control:170}});
 const crosswind=await forecast({...spec,weather:{...calm,side:24}});
 assert.equal(weak.finishRing.exact,true);
 assert(high.finishRing.radius<weak.finishRing.radius*.5);
 assert.notDeepEqual(crosswind.finishRing.center,weak.finishRing.center);
 assert.deepEqual(crosswind.finishRing.center,simulate({...spec,skills,curve:0,spin:0,weather:{...calm,side:24}}).end);
 const putt=await forecast({from:[pin[0],pin[1]-3],target:pin,club:clubs[4]});
 assert(putt.ring.radius>=0&&putt.ring.radius<2);
});

test('every executable strike finishes inside the exact blue ring, including tree and hazard outcomes',async()=>{
 const {shotPhysicalPoint}=await import('../shot-distance.mjs');
 for(const spec of [
  {from:tee,target:[0,125],club:clubs[0],curve:25,spin:40,weather:{...calm,side:7}},
  {from:[0,265],target:[0,333],club:clubs[2]},
  {from:[pin[0],pin[1]-3],target:pin,club:clubs[4],pace:1.13},
 ]){
  const input={skills,curve:0,spin:0,pace:1,weather:calm,...spec};
  const {finishRing:ring}=await forecast(input);
  let edge=0;
  for(let i=0;i<96;i++){
   const strike=simulate({...input,outcomeIndex:i});
   const point=shotPhysicalPoint(strike,false);
   edge=Math.max(edge,Math.hypot(point[0]-ring.center[0],point[1]-ring.center[1]));
  }
  assert.equal(edge,ring.radius);
  for(let seed=1;seed<220;seed++){
   const point=shotPhysicalPoint(simulate({...input,seed:seed*104729}),false);
   assert(Math.hypot(point[0]-ring.center[0],point[1]-ring.center[1])<=ring.radius+1e-8);
  }
  assert.equal((await forecast(input,{samples:24})).ring.exact,false);
 }
});

test('a normal drive needs a separate finish boundary after first bounce',async()=>{
 selectHole(1);
 const spec={from:tee,target:[0,142],club:clubs[0],skills,curve:0,spin:0,pace:1,weather:calm};
 const {shotPhysicalPoint}=await import('../shot-distance.mjs');
 const nominal=simulate(spec),touch=shotPhysicalPoint(nominal,true),rest=shotPhysicalPoint(nominal,false);
 const outcomes=Array.from({length:96},(_,outcomeIndex)=>simulate({...spec,outcomeIndex}));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const oldRadius=Math.max(...outcomes.map(s=>dist(touch,shotPhysicalPoint(s,true))));
 assert(outcomes.filter(s=>dist(touch,shotPhysicalPoint(s,false))>oldRadius).length>=90);
 const {ring,finishRing,rollout}=await forecast(spec);
 assert.deepEqual(ring.center,touch);
 assert.equal(ring.radius,oldRadius);
 assert.deepEqual(finishRing.center,rest);
 assert.equal(finishRing.radius,Math.max(...outcomes.map(s=>dist(rest,shotPhysicalPoint(s,false)))));
 assert(rollout.length>=3);
 const inside=([x,z])=>rollout.every(([a,b],i)=>{
  const [u,v]=rollout[(i+1)%rollout.length];
  return (u-a)*(z-b)-(v-b)*(x-a)>=-1e-8;
 });
 for(const strike of [nominal,...outcomes]){
   const contact=strike.frames.findIndex(f=>f.phase==='contact');
   assert(inside(shotPhysicalPoint(strike,false)));
   if(contact>=0)for(const {x,z} of strike.frames.slice(contact))assert(inside([x,z]));
 }
 const putted=await forecast({from:[pin[0],pin[1]-3],target:pin,club:clubs[4]});
 assert.deepEqual(putted.rollout,[]);
 assert.deepEqual(putted.ring,putted.finishRing);
});

test('high Control highlights the central landing zone without changing the exact outer bound or putt read',async()=>{
 selectHole(1);
 const spec={from:tee,target:[0,142],club:clubs[0],skills:{...skills,control:190},curve:0,spin:0,pace:1,weather:calm};
 const {shotPhysicalPoint}=await import('../shot-distance.mjs');
 const result=await forecast(spec,{includeRollout:false});
 const distances=Array.from({length:96},(_,outcomeIndex)=>{
  const p=shotPhysicalPoint(simulate({...spec,outcomeIndex}),true);
  return Math.hypot(p[0]-result.ring.center[0],p[1]-result.ring.center[1]);
 }).sort((a,b)=>a-b);
 assert.equal(result.ring.coreRadius,distances[Math.ceil(.8*96)-1]);
 assert.equal(result.ring.radius,distances.at(-1));
 assert(result.ring.coreRadius<result.ring.radius);
 assert.equal(result.samples,96);
 assert.equal((await forecast(spec,{samples:24})).ring.coreRadius,undefined);
 assert.equal((await forecast({...spec,skills:{...skills,control:142}})).ring.coreRadius,undefined);
 assert.equal(result.finishRing.coreRadius,undefined);
 const putt=await forecast({from:[pin[0],pin[1]-3],target:pin,club:clubs[4],skills:spec.skills});
 assert.equal(putt.ring.coreRadius,undefined);
 assert.deepEqual(putt.ring,putt.finishRing);
});
