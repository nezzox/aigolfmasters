import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {COURSE_CATALOG,loadCourse,selectHole,currentCourse,surface,height} from '../course.mjs';
import {previewSelection,puttingPoint,flightPatches} from './catalog.mjs';

assert.deepEqual(previewSelection(''),{id:'pebble-beach',number:7,pilot:true});
assert.deepEqual(previewSelection('?course=wrong&hole=99'),{id:'pebble-beach',number:7,pilot:true});
assert.deepEqual(previewSelection('?course=augusta-national&hole=12'),{id:'augusta-national',number:12,pilot:false});
assert.deepEqual(previewSelection('?course=pebble-beach&hole=7'),{id:'pebble-beach',number:7,pilot:true});
assert.deepEqual(previewSelection('?course=emirates-majlis&hole=1.5'),{id:'emirates-majlis',number:1,pilot:false});
const fs={fetchFile:async u=>new Response(await readFile(u))};
let tested=0;
for(const {id,name} of COURSE_CATALOG){
 await loadCourse(id,fs);
 assert.equal(currentCourse.holes.length,18);
 for(let i=1;i<=18;i++){
  selectHole(i,id);
  const hole=currentCourse.holes[i-1];
  const anchor=puttingPoint(hole,surface);
  assert.equal(surface(...anchor),'green',`${name} hole ${i} must have a playable putt`);
  assert.ok(Number.isFinite(height(...anchor)));
  assert.ok(Math.hypot(anchor[0]-hole.pin[0],anchor[1]-hole.pin[1])>=2.0);
  const patches=flightPatches(hole,anchor);
  assert.ok(patches.length<=9);
  assert.ok(patches.every(p=>p.nx>0&&p.nz>0));
  const inside=([x,z])=>patches.some(p=>x>=p.x0&&x<=p.x0+p.nx*p.dx&&z>=p.z0&&z<=p.z0+p.nz*p.dz);
  assert.ok(inside(hole.pin)&&inside(hole.tee),`preview must cover tee and pin for ${id} ${i}`);
  tested++;
 }
}
assert.equal(tested,360);
console.log(`${tested} holes with real putting lies and openable terrain previews.`);
