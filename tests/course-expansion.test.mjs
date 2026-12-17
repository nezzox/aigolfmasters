import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole,surface,COURSE_CATALOG,OLD_COURSE_ID} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {TRUE_COURSES_RELEASED} from '../course-registry.mjs';
import {starterClubs} from '../equipment.mjs';

const fetchFile=async url=>{
 try{
  const data=await readFile(url,'utf8');
  return {ok:true,json:async()=>JSON.parse(data)};
 }catch(e){if(e.code==='ENOENT')return {ok:false};throw e;}
};

test('each complete real-course draft feeds the actual shot simulator at every routed tee',async()=>{
 let checked=0;
 try{
  for(const entry of COURSE_CATALOG){
   if(entry.id===OLD_COURSE_ID)continue;
   const course=await loadCourse(entry.id,{allowDraft:true,fetchFile});
   assert.equal(course.status==='published',TRUE_COURSES_RELEASED);
   assert.equal(course.holes.length,entry.holeCount);
   assert(['measured','modeled'].includes(course.terrainMode));
   for(const h of course.holes){
    selectHole(h.number,course.id);
    assert.equal(h.surface(...h.tee),'tee');
    assert.equal(h.surface(...h.pin),'green');
    assert(Number.isFinite(h.height(...h.tee)));
    assert(Number.isFinite(h.height(...h.pin)));
    const shot=simulate({from:h.tee,target:h.pin,club:starterClubs[0],spin:0,curve:0,skills:{power:13,control:13,curve:12,spin:12},weather:{side:1.9,tail:-2.1,wet:.25},seed:1299+h.number});
    assert(shot.frames.every(f=>[f.x,f.z,f.y].every(Number.isFinite)),entry.id+' / '+h.number);
    assert(shot.end.every(Number.isFinite));
    checked++;
   }
  }
  assert.equal(checked,COURSE_CATALOG.filter(c=>c.id!==OLD_COURSE_ID).reduce((n,c)=>n+c.holeCount,0));
 } finally {selectHole(1,OLD_COURSE_ID);}
});

test('every True Course has a reachable cup from a short putt around its mapped green',async()=>{
 let checked=0;
 try{
  for(const entry of COURSE_CATALOG){
   const course=await loadCourse(entry.id,{allowDraft:true,fetchFile});
   for(const h of course.holes){
    selectHole(h.number,course.id);
    const pin=h.pin;
    const reachable=[[.28,0],[0,.28],[-.28,0],[0,-.28]].some(([x,z])=>{
     const from=[pin[0]+x,pin[1]+z];
     return surface(...from)!=='green'?false:[.8,1,1.2,1.35].some(pace=>simulate({from,target:pin,club:starterClubs[4],curve:0,spin:0,skills:{power:13,control:13,curve:12,spin:12},weather:{side:0,tail:0,wet:.2},pace,seed:0}).result==='holed');
    });
    assert(reachable,course.id+' hole '+h.number);
    checked++;
   }
  }
  assert.equal(checked,COURSE_CATALOG.reduce((n,c)=>n+c.holeCount,0));
 }finally{selectHole(1,OLD_COURSE_ID);}
});

test('Valderrama 13 keeps its source pin but does not inherit the severe near-cup terrain cell',async()=>{
 const course=await loadCourse('valderrama',{allowDraft:true,fetchFile});
 const h=course.holes[12],[x,z]=h.pin;
 selectHole(13,course.id);
 assert.equal(h.surface(x-2,z),'green');
 // Earlier raw input was +0.250 m on the left and flat on the other side.
 assert(Math.abs(h.height(x-2,z)-h.height(x,z))<.095);
 selectHole(1,OLD_COURSE_ID);
});

test('Ulriksdal follows nine unique mapped routes and records the official yellow scorecard separately',async()=>{
 const course=await loadCourse('ulriksdals-gk',{fetchFile});
 assert.equal(course.holes.length,9);
 assert.equal(course.terrainMode,'modeled');
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),30);
 assert.deepEqual(course.holes.map(h=>h.scorecardMeters),[235,110,254,296,105,135,75,150,125]);
 assert.equal(new Set(course.holes.map(h=>h.worldAt(...h.pin).join(','))).size,9);
 assert.match(course.credits.join(' '),/OpenStreetMap/);
 assert.equal(course.holes.filter(h=>h.modeledTee).length,9);
});

test('Ullna has all 18 mapped greens, includes real lake carries, and preserves the official par and white scorecard',async()=>{
 const course=await loadCourse('ullna-golf-cc',{fetchFile});
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.equal(course.holes.reduce((n,h)=>n+h.scorecardMeters,0),6236);
 assert.equal(course.holes.filter(h=>Math.abs(h.length-h.scorecardMeters)<=10).length,16);
 for(const n of [4,5,6,16,17]){
   const h=course.holes[n-1];
   assert.ok(h.scenery().polygons.some(p=>p.kind==='water'&&p.id===4662283),'mapped Ullnasjön on hole '+n);
   assert.ok(Array.from({length:99},(_,i)=>(i+1)/100).some(t=>h.surface(h.tee[0]+(h.pin[0]-h.tee[0])*t,h.tee[1]+(h.pin[1]-h.tee[1])*t)==='water'),'water along direct line hole '+n);
 }
});
