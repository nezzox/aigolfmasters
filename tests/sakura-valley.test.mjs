import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,courseEntry} from '../course.mjs';
import {makeWaterTable,surveyTrees} from '../course-landscape.mjs';

test('Sakura Valley is a standalone original 18-hole par-72 route, not a reskin',async()=>{
 const id='sakura-valley';
 assert.equal(courseEntry(id)?.creative,true);
 const course=await loadCourse(id,{fetchFile:()=>assert.fail('Original course requests no external survey')});
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.deepEqual([3,4,5].map(par=>course.holes.filter(h=>h.par===par).length),[4,10,4]);
 assert.equal(new Set(course.holes.map(h=>h.length)).size,18);
 const names=new Set(),props=new Set();
 for(const h of course.holes){
  const scene=h.scenery();
  names.add(h.name);
  assert.equal(h.surface(...h.tee),'tee');
  assert.equal(h.surface(...h.pin),'green');
  assert.ok(Math.abs(h.height(h.pin[0]+2,h.pin[1])-h.height(...h.pin))<.095);
  assert.ok(scene.polygons.some(p=>p.kind==='fairway')&&scene.polygons.filter(p=>p.kind==='sand').length>=2);
  assert.ok(surveyTrees({...h,courseId:id}).filter(t=>t.tree==='sakura').length>=24);
  for(const p of scene.points)if(p.kind!=='tree')props.add(p.kind);
 }
 assert.equal(names.size,18);
 assert.deepEqual([...props].sort(),['bridge','lantern','pavilion','torii']);
 const island=course.holes[15];
 assert.equal(island.surface(island.pin[0]+28,island.pin[1]),'water');
 assert.equal(makeWaterTable(island,island.height).lakeAt(...island.pin),null);
 assert.ok(makeWaterTable(island,island.height).lakeAt(island.pin[0]+28,island.pin[1]));
 assert.ok(course.holes[16].height(...course.holes[16].pin)-course.holes[16].height(...course.holes[16].tee)>14);
});
