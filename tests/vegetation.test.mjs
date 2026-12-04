import test from 'node:test';
import assert from 'node:assert/strict';
import {crownUV,treeFinish,regionalUnderstory,roundedTimber,crownHabit,understoryBeds,crownSprays} from '../vegetation.mjs';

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

test('round trunks share physical corners and radial normals at curved taper joints',()=>{
 const data=[],profile=[[[2,0,1],.62],[[2.15,1,1.15],.46],[[2.67,2,1.21],.28]];
 roundedTimber(data,26,profile,[.36,.32,.28],14,{seed:12,flare:.15});
 assert.equal(data.length,2*14*6*7);
 const vertices=Array.from({length:data.length/7},(_,i)=>data.slice(i*7,i*7+7));
 for(const [x,y,z,...packed] of vertices){
  assert([x,y,z].every(Number.isFinite));
  const channels=packed.slice(0,3).map(v=>(v-2)*256);
  const normal=channels.map(v=>(v-Math.floor(v)-.5)/.375);
  assert(Math.abs(Math.hypot(...normal)-1)<1e-8);
  assert.equal(packed[3],26);
 }
 const first=vertices.slice(0,84),second=vertices.slice(84);
 const key=v=>v.join(',');
 const shared=new Set(first.map(key).filter(s=>second.some(b=>key(b)===s)));
 assert.equal(shared.size,14,'shared ring does not crack or create a shading seam');
});

test('native cover beds stay clear of each marked playing footprint and have a fixed budget',()=>{
 const route=[[0,0],[0,200],[80,340]];
 const allowed=(x,z,r)=>x>r+15&&x<80-r&&z>r&&z<340-r;
 const beds=understoryBeds(route,12422,8,allowed);
 assert.deepEqual(beds,understoryBeds(route,12422,8,allowed));
 assert.ok(beds.length>125&&beds.length<=940);
 assert.ok(new Set(beds.map(b=>b.kind)).size>=3);
 assert(beds.every(b=>allowed(b.x,b.z,b.w*1.35)));
 const desert=understoryBeds(route,12422,1,allowed);
 assert(desert.length<beds.length&&desert.every(b=>b.kind==='fescue'));
 const species=['pine','gum','palm','cypress','hawthorn','sycamore','cork-oak'];
 assert.equal(new Set(species.map(k=>crownHabit(k,3).bark.join())).size,species.length);
 assert(new Set(Array.from({length:20},(_,i)=>crownHabit('pine',i).width)).size>15);
});

test('a volume of crown foliage uses offset bowed surfaces at the old pair budget',()=>{
 const data=[],copy=[];
 const build=target=>crownSprays(target,25,[4,7,9],1.7,1.3,1.2,.56,2,{seed:19182,spread:.59,droop:.17});
 build(data);build(copy);
 assert.deepEqual(copy,data);
 assert.equal(data.length,12*7);
 const point=i=>data.slice(i*7,i*7+3),d=(a,b)=>a.map((v,i)=>v-b[i]);
 const n=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const A=point(0),B=point(1),C=point(2),D=point(5);
 assert.ok(Math.abs(dot(n(d(B,A),d(C,A)),d(D,A)))>.04,'each sail is nonplanar');
 assert.ok(Math.hypot(...d(point(0),point(6)))>.22,'the second sail has its own branch anchor');
 for(let i=0;i<12;i++){
  const u=data[i*7+3],v=data[i*7+4];
  assert.ok(u>=0&&u<=1&&v>=0&&v<=1);
  assert.equal(data[i*7+6],25);
 }
});
