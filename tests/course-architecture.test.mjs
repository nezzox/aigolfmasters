import test from 'node:test';
import assert from 'node:assert/strict';
import {architectureFacade,architecturePalette,footprintArea} from '../course-architecture.mjs';
import {roofFinish} from '../course-scenics.mjs';
import {MAT} from '../world-art.mjs';

const quad=(out,c,m,a,b,d,e)=>[a,b,d,a,d,e].forEach(v=>out.push(...v,...c,m));
const houses={
 'abu-dhabi-national':1,'emirates-majlis':1,'royal-melbourne-west':2,'tpc-sawgrass-stadium':3,
 'augusta-national':4,'bethpage-black':5,'pine-valley':6,'pinehurst-no-2':6,
 'oakmont':7,'carnoustie-championship':8,'prestwick':8,'royal-county-down':8,
 'shinnecock-hills':8,'turnberry-ailsa':8,'cape-kidnappers':9,'torrey-pines-south':9,
 'valderrama':10,'wentworth-west':5
};
const footprint=[[0,0],[20,0],[20,8],[0,8]],floor=[1.0,1.02,1.11,1.3];
test('mapped footprints retain one anchored wall per edge; layered details stay shallow and bounded',()=>{
 const draw=(code,id,detail)=>{
  const out=[];
  architectureFacade({out,quad,MAT,outline:footprint,floor,eave:6.34,storeys:2,profile:architecturePalette(code,id,5529),detail,seed:5529});
  assert(out.every(Number.isFinite));
  for(let i=0;i<out.length;i+=7){
   assert(out[i]>=-.26&&out[i]<=20.26&&out[i+2]>=-.26&&out[i+2]<=8.26);
   assert(out[i+1]>=.7&&out[i+1]<=6.64);
  }
  return out;
 };
 const stamps=new Set();
 for(const [id,code] of Object.entries(houses)){
  const distant=draw(code,id,0),near=draw(code,id,2);
  assert.equal(distant.length/21,8);
  assert(near.length/21>90&&near.length/21<=324);
  assert(near.some((v,i)=>i%7===6&&v===MAT.glass));
  assert(near.some((v,i)=>i%7===6&&v===MAT.paint));
  assert.deepEqual(near,draw(code,id,2));
  stamps.add(distant.slice(3,6).join(','));
 }
 assert.equal(stamps.size,13,'regional palette variants, not one building material worldwide');
 assert.equal(footprintArea(footprint),160);
 const t=.52,co=Math.cos(t),si=Math.sin(t);
 assert.ok(Math.abs(footprintArea(footprint.map(([x,z])=>[x*co-z*si,x*si+z*co]))-160)<1e-8);
});
test('finish reads as an understated real ridge and does not expand the parent roof hull',()=>{
 const faces=[[[0,4,0],[18,4,0],[16,5.8,3],[2,5.8,3]],[[0,4,6],[18,4,6],[16,5.8,3],[2,5.8,3]]],samples=[];
 for(const style of ['stone','tin','shade']){
  const out=[];roofFinish({out,quad,MAT,col:[.36,.34,.29],style,faces});
  assert(out.length/21>=8&&out.length/21<=68);
  for(let i=0;i<out.length;i+=7)assert(out[i]>=0&&out[i]<=18&&out[i+2]>=0&&out[i+2]<=6&&out[i+1]>=4&&out[i+1]<=5.88);
  samples.push(out.length);
 }
 assert.equal(new Set(samples).size,3);
});
