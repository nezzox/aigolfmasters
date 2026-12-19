import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {clubById} from '../equipment.mjs';
import {shotPhysicalPoint} from '../shot-distance.mjs';
import {forecastShot} from '../shot-forecast.mjs';
const skills={power:40,control:82,curve:18,spin:20},weather={side:3,tail:-2,wet:.28};
const d='starter/driver',sw='starter/wedge-sw',p='starter/putter';
const scenes=[
 ['st-andrews-old',1,[0,10],[34,190],d],
 ['st-andrews-old',1,[7,321],[9,344],sw],
 ['st-andrews-old',1,[6.55,353],[7,353],p],
 ['lantern-district',1,[0,7],[12.5,173],d],
 ['lantern-district',1,[0,7],[78.1,153.6],d],
];
test('summary simulator preserves every physical endpoint and penalty versus full playback',async()=>{
 for(const [id,n,from,target,clubId] of scenes){
  await loadCourse(id);selectHole(n,id);
  const input={from,target,club:clubById(clubId),curve:8,spin:11,skills,weather};
  for(let i=0;i<96;i++){
   const full=simulate({...input,outcomeIndex:i}),short=simulate({...input,outcomeIndex:i},{summaryOnly:true});
   assert.deepEqual(short,{landing:shotPhysicalPoint(full,true),end:shotPhysicalPoint(full,false),result:full.result},id+' '+i);
  }
  const exact=await forecastShot(input,{budgetMs:250});
  const compact=await forecastShot(input,{budgetMs:250,includeRollout:false});
  assert.deepEqual(compact,{...exact,rollout:[]});
 }
});
