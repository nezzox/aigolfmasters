import test from 'node:test';
import assert from 'node:assert/strict';
import {crownUV,treeFinish,regionalUnderstory} from '../vegetation.mjs';

test('crown variants stay inside their existing shader ranges and do not alter the vertical wind weight',()=>{
 for(let i=0;i<4;i++){
  const left=crownUV(i,0),right=crownUV(i,1);
  assert.equal(left,i/4);assert.equal(right,(i+1)/4);
  for(const half of [.007,.507]){
   assert.ok(left*.486+half>=half);
   assert.ok(right*.486+half<=half+.486);
  }
  assert.equal(crownUV(i,.25),left+(right-left)*.25);
 }
});
test('local crown and bark choices are stable per tree, varied within species and separate by habitat',()=>{
 const records=species=>Array.from({length:240},(_,i)=>treeFinish(species,i*2292383-29370));
 const keys=species=>new Set(records(species).map(o=>o.crown));
 assert(keys('pine').size>=3);assert(keys('gum').size>=2);assert(keys('oak').size>=3);
 assert(records('gum').filter(x=>x.crown===1).length>170);
 assert(records('cypress').filter(x=>x.crown===1).length>165);
 assert(records('hawthorn').filter(x=>x.crown===3).length>150);
 for(const species of ['pine','gum','hazel','oak','cypress','hawthorn','palm']){
  const data=records(species);
  assert.deepEqual(data,records(species));
  assert(data.every(o=>o.width>=.83&&o.width<=1&&o.tint>.8&&o.tint<1.2&&o.bark>.85&&o.bark<1.2));
 }
});
test('understory palette leaves desert sparse, links heathery and wetlands reed-rich',()=>{
 const kinds=(code,wet=false,wood=false)=>new Set(Array.from({length:100},(_,i)=>regionalUnderstory(code,wet,wood,i/100)));
 assert.deepEqual(kinds(1),new Set(['fescue','grass']));
 assert(kinds(8).has('heather'));assert(kinds(8).has('gorse'));
 assert.equal(regionalUnderstory(3,true,false,.63),'grass');
 assert.equal(regionalUnderstory(5,false,true,.59),'leaf');
 assert(!kinds(3,true).has('heather'));
});
