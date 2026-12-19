import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_CATALOG,loadCourse,selectHole} from '../course.mjs';
import {COPPER_SPIRES_ID} from '../courses/copper-spires.mjs';
import {starterClubs} from '../equipment.mjs';
import {simulate} from '../golf.mjs';
import {weatherForVenue} from '../weather.mjs';

const hills=h=>Array.from({length:161},(_,i)=>{const z=h.tee[1]+(h.pin[1]-h.tee[1])*i/160;return h.height(h.fairway(z),z);});
test('Copper Spires has distinct routes, major elevations and sane tee and green shelves',async()=>{
 const c=await loadCourse(COPPER_SPIRES_ID);
 assert(COURSE_CATALOG.find(x=>x.id===c.id).creative);
 assert.equal(c.holes.length,18);
 assert.equal(c.holes.reduce((total,h)=>total+h.par,0),72);
 assert.equal(new Set(c.holes.map(h=>h.name)).size,18);
 assert.equal(new Set(c.holes.map(h=>JSON.stringify(h.route))).size,18);
 let lowest=0,highest=0;
 for(const h of c.holes){
  const v=hills(h);
  assert(Math.max(...v)-Math.min(...v)>=33,h.name);
  lowest=Math.min(lowest,h.height(...h.pin));highest=Math.max(highest,h.height(...h.pin));
  assert.equal(h.surface(...h.tee),'tee');assert.equal(h.surface(...h.pin),'green');
  assert.equal(h.height(...h.tee),0);
  assert(Math.abs(h.height(h.pin[0]+1,h.pin[1])-h.height(...h.pin))<.037,h.name);
  assert(Math.abs(h.height(h.pin[0],h.pin[1]+1)-h.height(...h.pin))<.03,h.name);
  assert.equal(weatherForVenue(h,71,58000).rain,0);
  assert.deepEqual(new Set(h.sceneryPoints().map(p=>p.kind)).has('desert-saguaro'),true);
  assert(h.sceneryPoints().every(p=>h.surface(...p.location)==='out'),h.name);
 }
 assert(lowest<=-39&&highest>=23);
});
test('starter clubs leave the tee with finite ball flight on all 18 desert holes',async()=>{
 const c=await loadCourse(COPPER_SPIRES_ID);
 try{
  for(const h of c.holes){
   selectHole(h.number,c.id);
   const target=h.par===3?h.pin:h.route[2],club=h.par===3?starterClubs[1]:starterClubs[0];
   const shot=simulate({from:h.tee,target,club,pace:1,skills:{power:13,control:13,curve:12,spin:12},
    weather:weatherForVenue(h,71,0),curve:0,spin:0,seed:0,outcomeIndex:0});
   assert(shot.frames.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)),h.name);
   assert(shot.frames.some(frame=>frame.z>h.tee[1]+60),h.name);
  }
 }finally{selectHole(1);}
});
