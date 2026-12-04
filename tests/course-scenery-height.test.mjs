import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse} from '../course.mjs';

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
test('non-coastal scenery continues the measured grade at the rotated survey edge',async()=>{
 for(const id of ['valderrama','oakmont','shinnecock-hills']){
  const course=await loadCourse(id,{allowDraft:true,fetchFile});
  const readName=id==='shinnecock-hills'?'shinnecock':id;
  const {grid:g}=JSON.parse(await readFile(new URL('../courses/'+readName+'.height.json',import.meta.url),'utf8'));
  const [e0,n0]=g.start,e1=e0+g.step*(g.width-1),n1=n0+g.step*(g.height-1);
  for(const h of [course.holes[0],course.holes[12],course.holes[17]]){
   const o=h.worldAt(0,0),u=h.worldAt(1,0).map((v,i)=>v-o[i]),v=h.worldAt(0,1).map((p,i)=>p-o[i]);
   const local=(e,n)=>[(e-o[0])*u[0]+(n-o[1])*u[1],(e-o[0])*v[0]+(n-o[1])*v[1]];
   for(const e of [e0,e1])for(const fraction of [.25,.5,.75]){
    const n=n0+fraction*(n1-n0),d=e===e0?-1:1;
    const inside=local(e-d*.025,n),outside=local(e+d*.025,n);
    assert(Number.isFinite(h.surveyHeight(...inside)));
    assert.equal(h.surveyHeight(...outside),null);
    assert(Math.abs(h.sceneryHeight(...outside)-h.sceneryHeight(...inside))<.08,id+' '+h.number);
   }
   assert.equal(h.sceneryHeight(...h.pin),h.height(...h.pin));
  }
 }
});
