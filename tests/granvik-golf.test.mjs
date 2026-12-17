import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GRANVIK_ID,createGranvikCourse} from '../courses/granviksbanan.mjs';
import {makeWaterTable} from '../course-landscape.mjs';

const course=createGranvikCourse({id:GRANVIK_ID,name:'Granvik Golf Club',location:'Sweden · Creative'});
test('Granvik is an original 18-hole par-72 woodland layout with safe tees and playable greens',()=>{
 const holes=course.holes;
 assert.equal(holes.length,18);
 assert.equal(holes.reduce((n,h)=>n+h.par,0),72);
 assert.deepEqual([3,4,5].map(par=>holes.filter(h=>h.par===par).length),[4,10,4]);
 assert.equal(new Set(holes.map(h=>h.length)).size,18);
 for(const h of holes){
  assert.equal(h.surface(...h.tee),'tee',h.name);
  assert.equal(h.surface(...h.pin),'green',h.name);
  assert.equal(h.height(...h.tee),0);
  assert(h.route.every(([x,z])=>Number.isFinite(h.height(x,z))));
  const [x,z]=h.pin;
  const near=([dx,dz])=>h.height(x+dx,z+dz);
  assert.ok(Math.hypot((near([2,0])-near([-2,0]))/4,(near([0,2])-near([0,-2]))/4)<.06,h.name);
 }
 assert.ok(holes[3].height(...holes[3].pin)>11);
 assert.ok(holes[6].height(...holes[6].pin)<-7);
});
test('Granviken has a real water carry on hole 7 and a distinct pair of bays on hole 12',()=>{
 const h=course.holes[6], crossing=makeWaterTable(h,h.height);
 assert.equal(h.surface(4,99),'water');
 assert.equal(h.surface(...h.pin),'green');
 assert.ok(crossing.lakeAt(4,99));
 assert.equal(crossing.lakeAt(...h.tee),null);
 assert.equal(crossing.lakeAt(...h.pin),null);
 assert.equal(makeWaterTable(course.holes[11],course.holes[11].height).ponds.length,2);
 const points=course.holes.flatMap(h=>h.sceneryPoints());
 const types=new Set(points.map(p=>p.kind));
 for(const k of ['tree','swedish-cottage','swedish-boathouse','swedish-pier','swedish-outcrop'])assert.ok(types.has(k),k);
 assert.ok(points.some(p=>p.tag==='pine')&&points.some(p=>p.tag==='birch'));
 assert.equal(new Set(points.map(p=>p.id)).size,points.length);
});
