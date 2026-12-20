import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_CATALOG} from '../course.mjs';
import {referenceLight} from '../reference-light.mjs';

test('every one of the published courses has a bounded lighting profile',()=>{
 const courses=COURSE_CATALOG.filter(c=>c.status==='published');
 assert.equal(courses.length,37);
 for(const {id:courseId,holeCount} of courses)for(let number=1;number<=holeCount;number++){
  const p=referenceLight({courseId,number,bearing:number*19.5});
  const altitude=p.sun[1]/Math.hypot(...p.sun);
  if(courseId==='lantern-district')assert.ok(altitude>.15&&altitude<.3);
  else if(courseId==='ashfall-county')assert.ok(altitude>.30&&altitude<.40);
  else assert.ok(altitude>.4&&altitude<.8);
  assert.ok(p.radius>=48&&p.radius<=80);
  assert.ok(p.sky.every((value,i)=>value>p.bounce[i]&&value>0&&value<=1));
  assert.ok(p.direct.every(value=>value>=(courseId==='lantern-district'?.7:1)&&value<=3));
 }
 assert.equal(referenceLight({courseId:'unpublished-or-fictional'}),null);
});
test('the sun is stationary in world space when a course route turns',()=>{
 const toENU=([x,y,z],bearing)=>{
  const t=bearing*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
  return [x*c+z*s,y,-x*s+z*c];
 };
 for(const {id:courseId} of COURSE_CATALOG){
  const first=toENU(referenceLight({courseId,bearing:42}).sun,42);
  const turned=toENU(referenceLight({courseId,bearing:183}).sun,183);
  assert.ok(first.every((v,i)=>Math.abs(v-turned[i])<1e-12),courseId);
 }
});
test('the three approved visual reference profiles preserve their solar direction',()=>{
 for(const [courseId,bearing,sun] of [
  ['pebble-beach',299.45609608793217,[-.66,.49,-.56]],['st-andrews-old',274.2,[-.61,.52,.59]],['abu-dhabi-national',171.65547678142866,[-.51,.74,.43]]
 ])assert.deepEqual(referenceLight({courseId,bearing}).sun,sun);
});
