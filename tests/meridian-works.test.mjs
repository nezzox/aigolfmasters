import test from 'node:test';
import assert from 'node:assert/strict';
import {MERIDIAN_WORKS_ID,createMeridianWorks} from '../courses/meridian-works.mjs';
import {worldBounds,worldMeshes,worldPalette} from '../meridian-works-meshes.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {cityBlockSweep} from '../city-collision.mjs';
import {simulate,validBuild} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';

const course=createMeridianWorks();
const bag=name=>starterClubs.find(club=>club.name===name);
const skills={power:28,control:14,curve:0,spin:8};
const weather={side:0,tail:0,wet:0};

test('par-72 Creative course with six garden courts and 18 distinct terraced layouts',()=>{
 assert.equal(course.id,MERIDIAN_WORKS_ID);
 assert.equal(course.holes.length,18);
 assert.equal(new Set(course.holes.map(h=>h.name)).size,18);
 assert.equal(new Set(course.holes.map(h=>h.district)).size,6);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.equal(course.holes.reduce((n,h)=>n+h.length,0),6099);
 assert.equal(course.holes.filter(h=>h.par===3).length,4);
 assert.equal(course.holes.filter(h=>h.par===5).length,4);
 for(const h of course.holes){
  const prefix=h.number+' '+h.name;
  assert.equal(h.surface(...h.tee),'tee',prefix);
  assert.equal(h.surface(...h.pin),'green',prefix);
  assert.deepEqual(h.route[0],h.tee,prefix);
  assert.deepEqual(h.route.at(-1),h.pin,prefix);
  const fair=h.route.slice(4,-4).filter(([x,z])=>h.surface(x,z)==='fairway');
  assert(fair.length>=23,prefix+' has useful dry landing areas');
  const heights=fair.map(([x,z])=>h.height(x,z));
  assert(Math.max(...heights)-Math.min(...heights)>2.0,prefix+' has distinct levels');
  for(const [x,z] of [[3,0],[-3,0],[0,3],[0,-3]].map(([x,z])=>[h.pin[0]+x,h.pin[1]+z])){
   assert.equal(h.surface(x,z),'green',prefix);
   assert(Math.abs(h.height(x,z)-h.height(...h.pin))<=.08,prefix+' playable putting slope');
  }
  assert(!h.scenery().polygons.some(p=>p.kind==='water'),prefix+' bypasses the common natural lake render');
 }
});

test('each geometric canal and reflection basin mesh matches its gameplay hazard',()=>{
 const ids=new Set();
 for(const h of course.holes){
  assert(h.worldPools.length>=4,h.name);
  const canals=h.worldPools.filter(p=>p.kind==='canal');
  assert(canals.length>0&&canals.length<=2,h.name);
  for(const c of canals)assert.equal(h.surface(h.fairway(c.z),c.z),'water',h.name+' crosses the fairway');
  for(const p of h.worldPools){
   const label=h.name+' '+p.id;
   assert(!ids.has(p.id),label);ids.add(p.id);
   assert.equal(h.surface(p.x,p.z),'water',label);
   assert(h.height(p.x,p.z)<p.level-.2,label);
   assert.equal(p.outline.length,64,label);
   for(let j=0;j<p.outline.length;j++){
    const a=p.outline[j],b=p.outline[(j+1)%p.outline.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    for(const factor of [.2,.58,.97]){
     const x=p.x+(mid[0]-p.x)*factor,z=p.z+(mid[1]-p.z)*factor;
     assert.equal(h.surface(x,z),'water',label);
     assert(h.height(x,z)<=p.level-.20,label+' basin terrain lies below water');
    }
    const x=p.x+(mid[0]-p.x)*1.025,z=p.z+(mid[1]-p.z)*1.025;
    assert.notEqual(h.surface(x,z),'water',label+' perimeter is dry');
   }
  }
 }
 assert(ids.size>=80);
});

test('all scenic meshes are imported, indexed, bounded and fully grounded outside playable turf',()=>{
 assert.equal(Object.keys(worldMeshes).length,10);
 assert(worldPalette.some(([r,g,b,mat])=>r>g&&g>b&&mat===55),'warm emissive details');
 for(const [kind,[vertices,groups]] of Object.entries(worldMeshes)){
  const [x0,y0,z0,x1,y1,z1]=worldBounds[kind];
  assert.equal(y0,0,kind);
  assert(x1>x0&&y1>y0&&z1>z0,kind);
  assert(Math.abs(x0+x1)<.00101&&Math.abs(z0+z1)<.00101,kind);
  assert(vertices.length>=400&&vertices.length%3===0,kind);
  assert(vertices.every(Number.isSafeInteger),kind);
  for(const [mat,indices] of groups){
   assert(worldPalette[mat],kind);
   assert(indices.length%3===0&&indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i<vertices.length/3),kind);
  }
 }
 const ids=new Set(),variants=new Set();
 for(const h of course.holes){
  assert(h.worldProps.length>=27);
  const sweep=cityBlockSweep(h.cityBlocks);
  for(const q of h.worldProps){
   const label=h.name+' '+q.kind+' '+q.id;
   assert(!ids.has(q.id),label);ids.add(q.id);variants.add(q.kind);
   assert(Object.hasOwn(worldMeshes,q.kind),label);
   assert(q.w>0&&q.d>0&&q.height>0&&Number.isFinite(q.y),label);
   assert([0,Math.PI].includes(q.yaw),label);
   const widths=Math.ceil(q.w*1.6),depths=Math.ceil(q.d*1.6);
   for(let j=0;j<=depths;j++)for(let k=0;k<=widths;k++){
    const x=q.x+q.w*(k/widths-.5),z=q.z+q.d*(j/depths-.5);
    assert.equal(h.surface(x,z),'out',label+' never crosses turf or water');
    assert(Math.abs(h.height(x,z)-q.y)<1e-8,label+' never floats or is buried');
   }
   if(q.kind==='clock'||q.kind==='observatory'){
    const hit=sweep([q.x-q.w,q.y+q.height*.27,q.z],[q.x,q.y+q.height*.27,q.z]);
    assert(hit?.kind==='building',label+' physical masonry');
   }else if(q.kind==='arcade'){
    const u=q.yaw===0?.261:-.261,x=q.x+q.w*u,e=q.y+q.height*.41;
    assert.equal(sweep([x,e,q.z-q.d*.67],[x,e,q.z+q.d*.67]),null,label+' passable arch under roof');
   }
  }
 }
 assert.equal(variants.size,10);
 assert(ids.size>=800);
});

const routes=[
 [["Driver",65,10,282],["9-iron",65,14,321]],
 [["Driver",65,21.72,228],["5-iron",65,-12,353]],
 [["5-iron",65,-13,146]],
 [["Driver",-40,-10.05,228],["3-wood",65,21.06,423],["Lob wedge",65,23,465]],
 [["Driver",65,-1.66,228],["8-iron",65,-25,328]],
 [["5-iron",0,0,159]],
 [["Driver",-40,-15.67,228],["6-iron",65,8,343]],
 [["Driver",65,18.77,228],["3-wood",65,-53,489],["Gap wedge",65,-44,494]],
 [["Driver",0,25.87,220],["6-iron",65,-9,361]],
 [["Driver",65,-26.8,220],["6-iron",65,11,336]],
 [["5-iron",65,16,169]],
 [["Driver",-40,-24.39,228],["3-wood",-40,31.01,422],["Gap wedge",65,44,480]],
 [["Driver",-40,-9,299],["9-iron",65,-18,316]],
 [["Driver",0,-21.92,212],["5-iron",65,0,361]],
 [["4-hybrid",65,0,178]],
 [["Driver",65,31.74,220],["3-wood",-40,-32,495],["Pitching wedge",65,-30,489]],
 [["Driver",65,-7.97,204],["5-iron",65,34,362]],
 [["Driver",-40,24,228],["5-iron",65,-24,381]],
];
test('all 18 greens are reachable in regulation using production physics and starter clubs',async()=>{
 assert(validBuild(skills));
 const {holes}=await loadCourse(MERIDIAN_WORKS_ID);
 for(const h of holes){
  selectHole(h.number,MERIDIAN_WORKS_ID);
  const shots=routes[h.number-1];
  assert(shots.length<=h.par-2,h.name);
  let from=h.tee;
  for(const [name,spin,x,z] of shots){
   const ball=simulate({from,target:[x,z],club:bag(name),spin,curve:0,skills,weather});
   assert(['holed','stopped'].includes(ball.result),h.name+' '+name);
   assert(['fairway','rough','green'].includes(h.surface(...ball.end)),h.name+' '+name+' dry playing lie');
   from=ball.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});

test('a short shot into the first canal of any hole takes a water penalty and gets dry relief',async()=>{
 const {holes}=await loadCourse(MERIDIAN_WORKS_ID);
 for(const h of holes){
  selectHole(h.number,MERIDIAN_WORKS_ID);
  const c=h.worldPools.find(p=>p.kind==='canal'),z=c.z-20;
  const ball=simulate({from:[h.fairway(z),z],target:[c.x,c.z],club:bag('Lob wedge'),spin:40,curve:0,skills,weather});
  assert.equal(ball.result,'water',h.name);
  assert(ball.events.some(e=>e.kind==='water'),h.name);
  assert.equal(h.surface(...ball.end),'fairway',h.name+' takes dry relief from the canal');
 }
});
