import test from 'node:test';
import assert from 'node:assert/strict';
import {createZephyrCrown} from '../courses/zephyr-crown.mjs';
import {buildSurveyWorld} from '../course-landscape.mjs';
import {MAT} from '../world-art.mjs';

test('Zephyr Crown does not scatter ground vegetation into the gaps between islands',()=>{
 const course=createZephyrCrown();
 const tri=(a,c,m,...p)=>p.forEach(v=>a.push(...v,...c,m));
 const quad=(a,c,m,p,q,r,s)=>tri(a,c,m,p,q,r,p,r,s);
 for(const hole of course.holes){
  const h={...hole,courseId:course.id};
  const {foliage}=buildSurveyWorld({tri,quad,box(){},bar(){},groundHeight:hole.surveyHeight,h,MAT});
  assert.ok(foliage.length>=21,'expected visible ground cover on hole '+hole.number);
  let floating=0;
  for(let i=0;i<foliage.length;i+=7)if(hole.voidAt(foliage[i],foliage[i+2]))floating++;
  assert.equal(floating,0,'unsupported vegetation vertices on hole '+hole.number);
 }
});
