import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,courseEntry} from '../course.mjs';
import {makeWaterTable,surveyTrees} from '../course-landscape.mjs';

const id='elderwild-highlands',course=await loadCourse(id);
const lieSet=new Set(['tee','fairway','green','rough','heavy','gravel','sand','out']);
test('Elderwild is an original playable par-72 fantasy course with no water',()=>{
 assert.equal(courseEntry(id).creative,true);
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 const tags=new Set();
 for(const h of course.holes){
  const [a,b,c,d]=h.bounds;
  assert.equal(h.seaLevel,null);
  assert.equal(h.hasBurn,false);
  assert.equal(makeWaterTable(h,h.height).ponds.length,0);
  assert(!h.scenery().polygons.some(p=>p.kind==='water'));
  assert.equal(h.surface(...h.tee),'tee');
  assert.equal(h.surface(...h.pin),'green');
  assert.equal(h.height(...h.tee),0);
  assert(h.route.slice(1,-1).every(p=>h.surface(...p)==='fairway'),h.name);
  const [x,z]=h.pin;
  for(const [u,v] of [[x,z],[x-4,z],[x+4,z],[x,z-4],[x,z+4]]){
   const slope=Math.hypot((h.height(u+.5,v)-h.height(u-.5,v)),(h.height(u,v+.5)-h.height(u,v-.5)));
   assert(slope<.08,h.name);
  }
  for(let x=a;x<=b;x+=4)for(let z=c;z<=d;z+=4){
   assert(lieSet.has(h.surface(x,z)),h.name);
   assert(Number.isFinite(h.height(x,z)));
  }
  const trees=surveyTrees({...h,courseId:id});
  assert(trees.length>=100&&trees.length<=188,h.name);
  assert(trees.every(t=>h.surface(t.x,t.z)==='heavy'),h.name);
  for(const p of h.sceneryPoints().filter(p=>p.kind!=='tree')){
   tags.add(p.kind);assert(!['tee','fairway','green','sand'].includes(h.surface(...p.location)),h.name+': '+p.kind);
  }
 }
 assert.deepEqual([...tags].sort(),['elderwild-gate','elderwild-keep','elderwild-outcrop','elderwild-rune']);
});
test('Elderwild’s climbs and deep valleys are real gameplay terrain, not just distant scenery',()=>{
 const holes=course.holes;
 assert(holes[2].height(...holes[2].pin)<-36);
 assert(holes[3].height(...holes[3].pin)>39);
 const first=holes[0],z=first.pin[1]*.50,centre=first.fairway(z);
 assert(first.height(centre,z)<-21);
 assert(Math.max(first.height(centre+68,z),first.height(centre-68,z))-first.height(centre,z)>45);
});
