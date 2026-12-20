import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate,clubs} from '../golf.mjs';
import {paradeStructureSweep,collisionKinds} from '../parade-structure-collision.mjs';
import {paradeColliderOrigins} from '../parade-collider-origins.mjs';

const weather={side:0,tail:0,wet:0},skills={power:0,control:0,curve:0,spin:0};
const shots=[
 ['ragnarok', [19.890329553501843,12],3,'treeId',7331155],
 ['mycelium-deep',[30.682815764889124,17],3,'treeId',7581360],
 ['meridian-works',[-60.883290300691705,45.34],2,'buildingId',7981220],
 ['verdigris-basin',[39.10966518909323,74.8739],2,'buildingId',8401598],
];

test('the simulator and forecast agree on real solid scenery contacts in all four audited worlds',async()=>{
 for(const [id,target,c,key,p] of shots){
  const course=await loadCourse(id),h=course.holes[0];selectHole(1,id);
  const input={from:h.tee,target,club:clubs[c],skills,weather,spin:0,curve:0};
  const real=simulate(input),forecast=simulate(input,{summaryOnly:true});
  assert.ok(real.events.some(e=>e[key]===p),id);
  const end=real.frames.at(-1);assert.deepEqual(forecast.end,[end.x,end.z],id);
  assert.equal(forecast.result,real.result,id);
 }
});

test('each of the newest courses has finite, bounded colliders matching Blender bounds and no ceiling/fx envelope',async()=>{
 for(const [id,frames] of Object.entries(paradeColliderOrigins)){
  const kit=await import('../'+id+'-meshes.mjs'),meshBounds=kit.worldBounds??kit.ragnarokBounds;
  for(const [kind,frame] of Object.entries(frames)){
   const b=meshBounds[kind];assert.deepEqual(frame.size,b.slice(0,3).map((v,i)=>+(b[i+3]-v).toFixed(6)));
  }
  const course=await loadCourse(id);
  assert.equal(course.holes.length,18);
  for(const h of course.holes){
   const placements=h.worldProps??h.volcanicProps;
   for(const p of placements.filter(p=>frames[p.kind])){
    const solo={...h,worldProps:[p]},sweep=paradeStructureSweep(solo,h.height,.02135);
    const y=p.y+p.height*1.14;
    assert.equal(sweep([p.x-p.w,y,p.z],[p.x+p.w,y,p.z]),null,id+' '+p.kind+' is clear above the model');
   }
   for(const p of placements.filter(p=>['airship','roof','isle','island','fissure'].includes(p.kind))){
    const sweep=paradeStructureSweep({...h,worldProps:[p]},h.height,.02135);
    const y=p.y+p.height*.3;
    assert.equal(sweep([p.x-p.w,y,p.z],[p.x+p.w,y,p.z]),null,id+' '+p.kind+' is not an invisible blocker');
   }
  }
  if(id!=='zephyr-crown')assert.deepEqual(Object.keys(frames).sort(),[...collisionKinds[id]].sort());
 }
});

test('Verdigris temple gateways keep their opening while the columns stop a shot',async()=>{
 const course=await loadCourse('verdigris-basin');
 const h=course.holes.find(h=>h.worldProps.some(p=>p.kind==='lintel'));
 const p=h.worldProps.find(p=>p.kind==='lintel');
 const {size:[w,m,d],origin:[cx,cy,cz]}=paradeColliderOrigins['verdigris-basin'].lintel;
 const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
 const transform=(x,z)=>{const a=(x-cx)*p.w/w,b=(z-cz)*p.d/d;return [p.x+a*cos-b*sin,p.y+(2.2-cy)*p.height/m,p.z+a*sin+b*cos];};
 const sweep=paradeStructureSweep({...h,worldProps:[p]},h.height,.02135);
 assert.equal(sweep(transform(0,-5),transform(0,5)),null);
 assert.equal(sweep(transform(3.97,-5),transform(3.97,5))?.id,p.id);
});
