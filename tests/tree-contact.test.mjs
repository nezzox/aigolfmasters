import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeTrunkSweep,makeTreeSweep,reboundFromTrunk,respondToCrown} from '../shot-tree-contact.mjs';
import {loadCourse,selectHole,tee,pin,bounds,height,surface,currentHole,COURSE_CATALOG,OLD_COURSE_ID} from '../course.mjs';
import {mappedTreeTrunks,surveyTreeCollision,surveyTrees} from '../course-landscape.mjs';
import {pebbleTreeTrunks,pacificTreeCollision,pacificTrees} from '../pebble-world.mjs';
import {oldCourseTrees,oldCourseTreeCollision} from '../old-course-trees.mjs';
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

test('a leafy crown slows flight once; bark still deflects even when the crown was crossed',()=>{
 const tree={id:'spruce',segments:[{from:[0,0,0],to:[0,8,0],radius:.26}],crowns:[{centre:[0,6,0],radii:[2,2,2],resistance:.45}]};
 const sweep=makeTreeSweep([tree],PHYSICAL_BALL_RADIUS),seen=new Set();
 const leaves=sweep([-6,6,0],[6,6,0],1,seen);
 assert.equal(leaves.kind,'crown');assert.equal(leaves.id,tree.id);
 assert(near(-6+12*leaves.t,-2));
 const slowed=respondToCrown([18,-2,0],leaves.normal,leaves.resistance);
 assert(slowed[0]>0&&slowed[0]<14,'leaves slow and do not reverse the shot');
 seen.add(leaves.id);
 assert.equal(sweep([-6,6,1],[6,6,1],1,seen),null,'avoids frame-by-frame drag');
 assert.equal(sweep([-6,6,0],[6,6,0],1,seen)?.id,tree.id,'bark is still solid');
 assert.equal(sweep([-6,9,0],[6,9,0],1,new Set()),null);
 assert.equal(sweep([-6,2,1],[6,2,1],1,new Set()),null,'open ground below the leaves');
 assert.equal(sweep([-6,6,1],[6,6,1],1,null),null,'roll uses trunks only');
});

test('a modeled Bethpage woodland tree now affects playable shots through bark and crown',async()=>{
 await loadCourse('bethpage-black',{allowDraft:true,fetchFile});
 try{
  selectHole(1,'bethpage-black');
  const layout={...currentHole,tee,pin,bounds};
  const tree=surveyTreeCollision(layout,height).find(t=>t.id===12677394);
  assert(tree&&!tree.mapped);
  assert(surveyTrees(layout).some(t=>t.id===tree.id));
  const cross=spec([tree.x+16,tree.z],[tree.x-60,tree.z],clubs[1]);
  const leaves=simulate(cross);
  assert.equal(contact(leaves)?.contact,'crown');
  assert.equal(contact(leaves)?.treeId,tree.id);
  assert.equal(leaves.events.filter(e=>e.treeId===tree.id&&e.contact==='crown').length,1);
  assert(leaves.end[0]>tree.x-29,'the canopy slows the ball before the intended carry');
  assert.deepEqual(simulate(cross),leaves,'forecast and replay repeat the same canopy crossing');
  const trunk=simulate(spec([tree.x,tree.z+4],[tree.x,tree.z-100],clubs[1]));
  assert.equal(contact(trunk)?.contact,'trunk');
  assert.equal(contact(trunk)?.treeId,tree.id);
  assert(trunk.end[1]>tree.z,'it rebounds instead of continuing down the woodland');
  verifyFinite(leaves);verifyFinite(trunk);
 }finally{selectHole(1);}
});

test('St Andrews edge trees are no longer explicitly ghosted out of flight',()=>{
 selectHole(1);
 const id='links:1:5:6',tree=oldCourseTreeCollision({...currentHole,tee,pin,bounds},height).find(t=>t.id===id);
 assert(tree);
 // Keep the crossing in the crown with the shorter heavy-rough launch range.
 const shot=spec([tree.x-49,tree.z+49],[tree.x+65,tree.z-65],clubs[1]);
 assert.notEqual(surface(...shot.from),'out');
 assert.equal(simulate(shot).events.find(e=>e.treeId===id)?.contact,'crown');
});

test('all playable holes share identical tree placement IDs for their draw and collision paths',async()=>{
 let scanned=0,modeledTrees=0,artTrees=0;
 try{
  for(const {id} of COURSE_CATALOG){
   const course=await loadCourse(id,{allowDraft:true,fetchFile});
   for(const {number} of course.holes){
    selectHole(number,id);
    const h={...currentHole,tee,pin,bounds};
    const old=id===OLD_COURSE_ID,pebble=h.theme==='pacific-coast';
    const render=(old?oldCourseTrees:pebble?pacificTrees:surveyTrees)(h);
    const physical=(old?oldCourseTreeCollision:pebble?pacificTreeCollision:surveyTreeCollision)(h,height);
    assert.deepEqual(render.map(t=>[t.id,t.x,t.z]),physical.map(t=>[t.id,t.x,t.z]),id+' hole '+number);
    assert.equal(new Set(physical.map(t=>t.id)).size,physical.length,id+' hole '+number+' unique tree IDs');
    assert(physical.every(t=>t.segments.every(s=>[...s.from,...s.to,s.radius].every(Number.isFinite))),id+' hole '+number+' finite capsules');
    artTrees+=render.length;modeledTrees+=physical.filter(t=>!t.mapped).length;
    scanned++;
   }
  }
  assert.equal(scanned,COURSE_CATALOG.reduce((sum,c)=>sum+c.holeCount,0));assert(artTrees>1000&&modeledTrees>1000);
 }finally{selectHole(1);}
});
