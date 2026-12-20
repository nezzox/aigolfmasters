import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {OLD_COURSE_ID,COURSE_CATALOG,holes,getCourse,loadCourse,selectHole} from '../course.mjs';
import * as C from '../course.mjs';
import {TRUE_COURSES_RELEASED} from '../course-registry.mjs';
import {validCheckpoint,holeResult} from '../round.mjs';
import {clubs,simulate,maxCarry} from '../golf.mjs';

const weather={side:3,tail:-2,wet:.2};
const skills={power:20,control:15,curve:10,spin:5};
const fetchFile=async url=>{
 assert.match(url.pathname,/\/courses\/pebble\.(?:geo|height)\.json$/);
 return {ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))};
};
test('catalog preserves the real layouts and lists fifteen original courses',async()=>{
 assert.equal(COURSE_CATALOG.filter(c=>!c.creative).length,22);
 assert.deepEqual(COURSE_CATALOG.filter(c=>c.creative).map(c=>c.id),['sakura-valley','granvik-golf-club','elderwild-highlands','skyfoundry-championship','north-pole-open','copper-spires','lantern-district','ashfall-county','ragnarok','zephyr-crown','mycelium-deep','meridian-works','verdigris-basin','stormglass-abbey','tilt-arcade']);
 assert.equal(new Set(COURSE_CATALOG.map(c=>c.id)).size,37);
 assert.deepEqual(COURSE_CATALOG.filter(c=>c.status==='published').map(c=>c.id),TRUE_COURSES_RELEASED?COURSE_CATALOG.map(c=>c.id):[OLD_COURSE_ID,'ullna-golf-cc','ulriksdals-gk','sakura-valley','granvik-golf-club','elderwild-highlands','skyfoundry-championship','north-pole-open','copper-spires','lantern-district','ashfall-county','ragnarok','zephyr-crown','mycelium-deep','meridian-works','verdigris-basin','stormglass-abbey','tilt-arcade']);
 assert.equal(getCourse().holes,holes);
 assert.equal(getCourse('pebble-beach'),null);
 if(!TRUE_COURSES_RELEASED)await assert.rejects(loadCourse('augusta-national',{fetchFile}),/No playable survey/);
 assert.throws(()=>selectHole(1,'augusta-national'),/Course is not loaded/);
 assert.equal(C.currentCourse.id,OLD_COURSE_ID);
});
test('a refused survey download leaves the prior course selected and can be retried',async()=>{
 selectHole(2);
 const old=C.currentHole;
 await assert.rejects(loadCourse('pebble-beach',{fetchFile:async()=>({ok:false})}),/Course source unavailable/);
 assert.equal(getCourse('pebble-beach'),null);
 assert.strictEqual(C.currentHole,old);
 selectHole(1);
});
test('Pebble loads on demand; 18 measured layouts feed the game simulator without disrupting the Old Course',async()=>{
 selectHole(2);const old=C.currentHole;
 assert.throws(()=>selectHole(1,'pebble-beach'),/not loaded/);
 const [p,q]=await Promise.all([loadCourse('pebble-beach',{fetchFile}),loadCourse('pebble-beach',{fetchFile})]);
 assert.strictEqual(p,q);
 assert.equal(p.status,TRUE_COURSES_RELEASED?'published':'survey');
 assert.equal(C.currentHole,old);
 assert.equal(p.holes.length,18);
 assert.equal(p.holes.reduce((sum,h)=>sum+h.par,0),72);
 try{
  for(const h of p.holes){
   selectHole(h.number,p.id);
   assert.equal(C.currentHole.courseId,p.id);
   assert.equal(C.currentCourse,p);
   assert.equal(C.surface(...h.tee),'tee');
   assert.equal(C.surface(...h.pin),'green');
   assert.equal(C.height(...h.tee),0);
   assert(Number.isFinite(C.height(...h.pin)));
   assert(h.length>=Math.round(h.pin[1]-h.tee[1]));
   assert.equal(C.surface(h.bounds[0]-1,h.tee[1]),'out');
   const club=clubs[0],distance=Math.min(h.pin[1]-h.tee[1],maxCarry(h.tee,club,skills,weather)*.82);
   const target=[h.fairway(10+distance),10+distance];
   const shot=simulate({from:h.tee,target,club,skills,weather,spin:0,curve:0,seed:42});
   assert(shot.frames.length>10);
   assert(shot.end.every(Number.isFinite));
  }
  selectHole(18,p.id);
  assert.equal(C.surface(-60,150),'water');
  assert.equal(C.surface(60,150),'fairway');
  assert(C.height(60,150)>C.height(-60,150)+4);
  assert.deepEqual(C.currentHole.worldAt(...C.tee),[485.6,895]);
  assert.equal(C.currentHole.mappedAt(60,150),'fairway');
  assert(C.currentHole.coastDistance(60,150)>0);
  assert(C.currentHole.coastDistance(-60,150)<0);
  assert.equal(C.currentHole.surveyHeight(...C.tee),0);
  assert.equal(C.currentHole.surveyHeight(60,150),C.height(60,150));
  assert.equal(C.currentHole.surveyHeight(1e6,1e6),null);
  const [x0,x1,z0,z1]=C.currentHole.mapBounds;
  assert(x0<C.tee[0]&&C.tee[0]<x1&&z0<C.tee[1]&&C.tee[1]<z1);
  assert.equal(C.burnZ(0),Infinity);
  const scenery=C.currentHole.scenery();
  assert(scenery.lines.some(line=>line.kind==='coastline'));
  assert(scenery.points.some(point=>point.kind==='tree'));
  assert(scenery.polygons.some(poly=>poly.kind==='sand'));
  assert.strictEqual(C.currentHole.scenery(),scenery);
 }finally{selectHole(1);}
 assert.equal(C.currentCourse.id,OLD_COURSE_ID);
 assert.equal(C.currentHole.name,'Burn');
 assert.equal(C.surface(...C.pin),'green');
});
test('solo checkpoints are tied to the selected course, not merely a hole number',async()=>{
 const p=await loadCourse('pebble-beach',{fetchFile});
 const fixture=(course)=>({courseId:course.id,number:2,length:6,ball:[...course.holes[1].tee],count:0,
  season:12,elapsed:1000,results:[holeResult(course.holes[0],4)]});
 const record=fixture(p),legacy=fixture(getCourse());delete legacy.courseId;
 assert.equal(validCheckpoint(record,p),true);
 assert.equal(validCheckpoint(record,holes),false);
 assert.equal(validCheckpoint({...record,courseId:undefined},p),false);
 assert.equal(validCheckpoint({...record,courseId:'augusta-national'},p),false);
 assert.equal(validCheckpoint(legacy,holes),true);
 assert.equal(validCheckpoint(legacy,p),false);
});
