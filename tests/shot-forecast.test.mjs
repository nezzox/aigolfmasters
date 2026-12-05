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
 assert(a.low<a.chance&&a.high>a.chance);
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
 const spec={from:tee,target:[0,195],club:clubs[0],skills:{...skills,control:175,power:0}};
 const weak=await forecast(spec),strong=await forecast({...spec,skills:{...spec.skills,power:160}});
 assert(weak.chance<strong.chance);
 assert.equal(strong.kind,'landing');
 const fairway=await forecast({from:[12,168],target:[12,238],club:clubs[1]});
 const rough=await forecast({from:[-48,168],target:[-48,238],club:clubs[1]});
 const crosswind=await forecast({from:[12,168],target:[12,238],club:clubs[1],weather:{...calm,side:10}});
 assert.equal(surface(-48,168),'heavy');
 assert(fairway.chance>rough.chance);
 assert(fairway.chance>crosswind.chance);
 const water=await forecast({from:[0,265],target:[0,333],club:clubs[2],skills:{...skills,control:200}});
 assert.equal(water.hits,0);
 assert(water.high>0); // Sample size doesn't justify saying "impossible".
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

test('ring uses the measured radius covering at least 80% of misses, not an inverse score',()=>{
 assert.equal(shotRingRadius([80,4,0,10,7]),10);
 assert.equal(shotRingRadius([0,0,0,0,1]),0);
 assert.equal(shotRingRadius([]),null);
});

test('the ring shrinks for greater Control and less swing effort, and follows the blue landing point in a strong crosswind',async()=>{
 selectHole(1);
 const shorter=starterClubs.find(c=>c.slot==='iron-7'),longer=starterClubs.find(c=>c.slot==='iron-6');
 const reach=maxCarry(tee,shorter,skills,calm),target=[tee[0],tee[1]+reach];
 const spec={from:tee,target,club:shorter};
 const weak=await forecast(spec),high=await forecast({...spec,skills:{...skills,control:170}});
 const smooth=await forecast({...spec,club:longer});
 const crosswind=await forecast({...spec,weather:{...calm,side:24}});
 assert.equal(weak.ring.coverage,80);
 assert(high.ring.radius<weak.ring.radius*.5);
 assert(smooth.ring.radius<weak.ring.radius*.85);
 assert.notDeepEqual(crosswind.ring.center,weak.ring.center);
 assert.deepEqual(crosswind.ring.center,simulate({...spec,skills,curve:0,spin:0,weather:{...calm,side:24}}).landing);
 const putt=await forecast({from:[pin[0],pin[1]-3],target:pin,club:clubs[4]});
 assert(putt.ring.radius>=0&&putt.ring.radius<2);
});
