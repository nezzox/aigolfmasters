import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeTrunkSweep,reboundFromTrunk} from '../shot-tree-contact.mjs';
import {loadCourse,selectHole,tee,pin,bounds,height,currentHole} from '../course.mjs';
import {mappedTreeTrunks} from '../course-landscape.mjs';
import {pebbleTreeTrunks} from '../pebble-world.mjs';
import {clubs,simulate,PHYSICAL_BALL_RADIUS} from '../golf.mjs';
import {forecastShot} from '../shot-forecast.mjs';

const near=(a,b,tol=1e-8)=>Math.abs(a-b)<tol;
const tree=(id,x,z,base=0,top=3,radius=.25)=>({id,x,z,base,top,radius});
const exactSweep=makeTrunkSweep([tree('later',18,12),tree('first',12,12)],PHYSICAL_BALL_RADIUS);

test('swept core detects the first mapped trunk even when both samples skip all occupied cells',()=>{
 const hit=exactSweep([-.8,1,12],[25.4,1,12]);
 assert.equal(hit.id,'first');
 assert(near(-.8+26.2*hit.t,12-.25-PHYSICAL_BALL_RADIUS));
 assert(hit.normal.every((v,i)=>near(v,[-1,0,0][i])));
 assert.equal(exactSweep([-.8,1,12],[25.4,1,12],.40),null,'ground took precedence');
 assert.equal(exactSweep([13,1,12],[25.4,1,12]).id,'later');
});

test('open paths, the canopy and the ground under a trunk core are not solid',()=>{
 for(const a of [[-.8,1,12.40],[-.8,3.01,12],[-.8,-.01,12],[-.8,1,12.25+PHYSICAL_BALL_RADIUS]]){
  assert.equal(exactSweep(a,[25.4,a[1],a[2]]),null);
 }
 assert.equal(makeTrunkSweep([],PHYSICAL_BALL_RADIUS),null);
 assert.equal(makeTrunkSweep([tree('invalid',0,0,0,2,NaN)],PHYSICAL_BALL_RADIUS),null);
});

test('segmented leaning core traces its axis; bounce reverses the normal and damps tangential motion',()=>{
 const trace=makeTrunkSweep([{id:'lean',segments:[{from:[0,0,0],to:[2,4,0],radius:.15}]}],PHYSICAL_BALL_RADIUS);
 const hit=trace([1.5,3,-2],[1.5,3,2]);
 assert.equal(hit.id,'lean');
 assert(near(-2+4*hit.t,-.15-PHYSICAL_BALL_RADIUS));
 assert.equal(trace([0,3,-2],[0,3,2]),null,'upright at old bottom location would be invisible');
 const incoming=[1,-2,25],out=reboundFromTrunk(incoming,hit.normal);
 assert(out[2]<0&&out[2]>-25);
 assert(out[0]>0&&out[0]<incoming[0]);
 assert(out[1]<0&&out[1]>incoming[1]);
 assert(Math.hypot(...out)<Math.hypot(...incoming));
});

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
const starter={power:13,control:13,curve:12,spin:12};
const calm={side:0,tail:0,wet:0};
const spec=(from,target,club)=>({from,target,club,spin:0,curve:0,skills:starter,weather:calm});
const contact=s=>s.events.find(e=>e.kind==='tree');
function verifyFinite(s){
 for(let i=0;i<s.frames.length;i++){
  const p=s.frames[i];
  assert([p.x,p.y,p.z].every(Number.isFinite));
  if(i){
   const q=s.frames[i-1];
   assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<2,'no sample-position jump');
  }
 }
}
test('Bethpage air and ground strikes actually deflect from the same rendered mapped tree',async()=>{
 const id='bethpage-black';
 await loadCourse(id,{allowDraft:true,fetchFile});
 try{
  selectHole(1,id);
  const t=mappedTreeTrunks({...currentHole,tee,pin,bounds},height).find(t=>t.id===7453284714);
  assert(t,'source-traced tree selected in rendered tree set');
  const {x,z}=t;
  const stroke=spec([x,z-4],[x,z+42],clubs[1]),s=simulate(stroke),hit=contact(s);
  assert.equal(hit?.treeId,t.id);
  assert.equal(s.frames[hit.frame].phase,'air');
  assert.equal(s.frames.findIndex(v=>v.phase==='contact'),s.events.find(e=>e.kind==='impact').frame);
  assert(s.events.find(e=>e.kind==='impact').frame>hit.frame,'tree precedes first touchdown');
  assert(Math.hypot(s.landing[0]-x,s.landing[1]-(z+42))>25);
  assert.equal(s.result,'stopped');
  verifyFinite(s);
  assert.deepEqual(simulate(stroke),s,'retake/player replay use identical dynamics');
  const p=simulate(spec([x,z-4],[x,z+7],clubs.at(-1)));
  const roll=contact(p);
  assert.equal(roll?.treeId,t.id);
  assert.equal(p.frames[roll.frame].phase,'roll');
  assert(p.end[1]<z,'roll was stopped and deflected before the tree center');
  verifyFinite(p);
  const hopper=simulate(spec([x,z-8],[x,z-.4],clubs[2]));
  const hop=contact(hopper);
  assert.equal(hop?.treeId,t.id);
  assert.equal(hopper.frames[hop.frame].phase,'bounce');
  assert(hopper.events.find(e=>e.kind==='impact').frame<hop.frame,'bounce follows a measured first touchdown');
  verifyFinite(hopper);
  const bypass=simulate(spec([x+1.4,z-4],[x+1.4,z+7],clubs.at(-1)));
  assert.equal(contact(bypass),undefined);
  // Rough limits putt range, but the offset ball still must roll past the tree.
  assert(bypass.end[1]>z+2,'real gap remains playable');
 }finally{selectHole(1);}
});

test('the forecast samples the deflections rather than promising a clear shot through mapped bark',async()=>{
 const id='bethpage-black';
 await loadCourse(id,{allowDraft:true,fetchFile});
 try{
  selectHole(1,id);
  const {x,z}=mappedTreeTrunks({...currentHole,tee,pin,bounds},height).find(t=>t.id===7453284714);
  const take=offset=>forecastShot({...spec([x+offset,z-2],[x+offset,z+35],clubs[1]),
    skills:{power:200,control:200,curve:200,spin:200}},{samples:32});
  const blocked=await take(0),around=await take(1.4);
  assert.equal(blocked.kind,'landing');
  assert.equal(blocked.hits,0);
  assert.equal(around.hits,32);
 }finally{selectHole(1);}
});

test('Pebble uses its own modeled mapped trunks, not generic hardwood envelopes',async()=>{
 const id='pebble-beach';
 await loadCourse(id,{allowDraft:true,fetchFile});
 try{
  selectHole(1,id);
  const t=pebbleTreeTrunks({...currentHole,tee,pin,bounds},height).find(t=>t.id===6435853692);
  assert(t,'mapped Pacific tree is visible and eligible');
  const stroke=spec([t.x-4,t.z],[t.x+42,t.z],clubs[1]);
  const s=simulate(stroke),hit=contact(s);
  assert.equal(hit?.treeId,t.id);
  assert(s.events.find(e=>e.kind==='impact').frame>hit.frame);
  assert.equal(s.result,'stopped');
  verifyFinite(s);
 }finally{selectHole(1);}
});
