import test from 'node:test';
import assert from 'node:assert/strict';
import {ZEPHYR_CROWN_ID,createZephyrCrown} from '../courses/zephyr-crown.mjs';
import {worldBounds,worldMeshes,worldPalette} from '../zephyr-crown-meshes.mjs';
import {zephyrStructureSweep,zephyrStructureKinds} from '../zephyr-structure-collision.mjs';
import {buildParadeArt} from '../parade-venue-art.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';
import {simulate,clubs as collisionTestClubs} from '../golf.mjs';

const course=createZephyrCrown();
const skill={power:0,control:0,curve:0,spin:0};
const calm={side:0,tail:0,wet:0};
const bag=name=>starterClubs.find(c=>c.name===name);
test('Zephyr Crown card is 18 original holes, four par threes and four par fives',()=>{
 assert.equal(course.id,ZEPHYR_CROWN_ID);
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.equal(new Set(course.holes.map(h=>h.name)).size,18);
 assert.equal(new Set(course.holes.map(h=>h.district)).size,6);
 assert.equal(course.holes.filter(h=>h.par===3).length,4);
 assert.equal(course.holes.filter(h=>h.par===5).length,4);
 for(const h of course.holes){
  const ds=h.skyIslands,outlines=h.islandOutlines;
  assert.equal(h.surface(...h.tee),'tee',h.name);
  assert.equal(h.surface(...h.pin),'green',h.name);
  assert.equal(ds.length,h.par===3?3:h.par+1);
  assert.equal(outlines.length,ds.length);
  assert.equal(h.route.length,ds.length);
  assert.equal(h.worldPools.length,0);
  assert(h.worldFalls.length>=2);
  assert(!h.voidAt(...h.tee)&&!h.voidAt(...h.pin));
  for(let n=0;n<ds.length;n++){
   const d=ds[n], outline=outlines[n], a=ds[n-1];
   assert(outline.length>=72);
   for(const [x,z] of outline)assert(Math.abs(h.voidDistance(x,z))<.001,h.name+' exact deck edge');
   assert(!h.voidAt(d.x,d.z)&&h.voidDistance(d.x,d.z)>17,h.name+' land');
   if(!a)continue;
   const gap=(a.z+a.rz+d.z-d.rz)*.5;
   assert(a.z+a.rz<d.z-d.rz,h.name+' separated islands');
   assert(h.voidAt(d.x,gap)&&h.surface(d.x,gap)==='out',h.name+' open sky is a real penalty');
  }
  for(const f of h.worldFalls){
   assert(Math.abs(h.voidDistance(f.x,f.z))<.15,h.name+' falls start at rock lip');
   assert(f.top-f.bottom>=21&&f.width>=3.8,h.name+' waterfalls');
  }
 }
});

test('Blender scenery is indexed and every grounded prop footprint is supported without blocking play',()=>{
 const keys=Object.keys(worldMeshes);
 assert.equal(keys.length,12);
 assert.deepEqual(Object.keys(worldBounds),keys);
 for(const kind of keys){
  const [verts,groups]=worldMeshes[kind],bounds=worldBounds[kind];
  assert(verts.length>=60&&verts.length%3===0,kind);
  assert(verts.every(Number.isSafeInteger));
  assert.equal(bounds[1],0,kind);
  assert(Math.abs(bounds[0]+bounds[3])<=.001000001&&Math.abs(bounds[2]+bounds[5])<=.001000001,kind);
  for(const [mi,indices] of groups){
   assert(worldPalette[mi],kind);
   assert(indices.length%3===0&&indices.length>=3,kind);
   assert(indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i*3<verts.length),kind);
   for(let j=0;j<indices.length;j+=3){
    const [a,b,c]=indices.slice(j,j+3).map(i=>verts.slice(i*3,i*3+3));
    const [ux,uy,uz]=b.map((v,k)=>v-a[k]), [vx,vy,vz]=c.map((v,k)=>v-a[k]);
    assert(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>0,kind+' zero-area triangle');
   }
  }
 }
 const ids=new Set(),shown=new Set();
 for(const h of course.holes){
  assert(h.worldProps.filter(p=>!p.anchor).length>=7,h.name);
  const supported=h.worldProps.filter(p=>p.support);
  assert.equal(supported.length,h.skyIslands.length);
  for(let i=0;i<supported.length;i++){
   const p=supported[i],d=h.skyIslands[i];
   assert(p.kind==='island'&&p.x===d.x&&p.z===d.z);
   assert(Math.abs(p.y+p.height-d.y+.1)<1e-8,h.name+' rock body meets turf');
   assert(p.w/2<d.rx&&p.d/2<d.rz,h.name+' rock cap fits underneath land');
  }
  for(const p of h.worldProps){
   assert(!ids.has(p.id)&&worldMeshes[p.kind]&&Number.isFinite(p.y)&&p.w>0&&p.d>0&&p.height>0,h.name);
   ids.add(p.id);shown.add(p.kind);
   if(p.anchor){assert(p.support||p.backdrop);continue;}
   const nx=Math.ceil(p.w*2),nz=Math.ceil(p.d*2);
   for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++){
    const [x,z]=[p.x+p.w*(a/nx-.5),p.z+p.d*(b/nz-.5)];
    assert(!h.voidAt(x,z),h.name+' '+p.kind+' floated');
    assert.equal(h.surface(x,z),'out',h.name+' '+p.kind+' obstructs playing turf');
    assert(Math.abs(h.height(x,z)-p.y)<1e-7,h.name+' '+p.kind+' buried/floated');
   }
  }
 }
 assert.equal(shown.size,12);
});

test('every void gap produces the ordinary out-of-bounds shot and dry relief',async()=>{
 const {holes}=await loadCourse(ZEPHYR_CROWN_ID);
 for(const h of holes){
  selectHole(h.number,ZEPHYR_CROWN_ID);
  const [a]=h.skyIslands,target=[0,a.z+a.rz+.25];
  const r=simulate({from:h.tee,target,club:bag('Lob wedge'),spin:0,curve:0,skills:skill,weather:calm});
  assert.equal(r.result,'out',h.name);
  assert(r.events.some(e=>e.kind==='out'),h.name);
  assert(!h.voidAt(...r.end),h.name+' dry relief');
 }
});

// These are actual starter-bag trajectories in calm conditions with all
// character skill values at zero, not distance-to-pin approximations.
const stockRoutes=[
 [["5-iron",65,-30,146.1],["3-wood",25,16,312]],
 [["4-hybrid",65,28,160.64],["3-wood",-20,0,330]],
 [["Driver",65,3,124]],
 [["5-wood",65,-32,164.8],["Driver",65,4,262.04],["3-wood",25,14,435]],
 [["4-hybrid",65,36,148.14],["3-wood",65,-8,307]],
 [["Driver",90,-9,139]],
 [["4-hybrid",65,-27,161.91],["3-wood",-20,-10,329]],
 [["Driver",25,26,165.46],["5-iron",65,23,300.88],["3-wood",65,-23,460]],
 [["5-iron",-20,11,156.48],["3-wood",65,41,312]],
 [["Driver",25,6,142],["5-wood",65,-27,296]],
 [["4-hybrid",65,9,151]],
 [["5-wood",65,-32,169.26],["Driver",25,-27,293.28],["3-wood",90,25,470]],
 [["Driver",65,28,160.38],["3-wood",90,-12,331]],
 [["4-hybrid",65,-35,157],["3-wood",-20,-7,313]],
 [["4-hybrid",65,14,155]],
 [["5-wood",65,28,172.4],["Driver",65,1,292.65],["5-wood",65,-14,449]],
 [["5-wood",65,31,168.96],["3-wood",65,16,336]],
 [["5-wood",65,-26,167.67],["3-wood",65,17,332]],
];
test('all greens can be reached in regulation with zero character skills and the starter bag',async()=>{
 const {holes}=await loadCourse(ZEPHYR_CROWN_ID);
 for(const h of holes){
  selectHole(h.number,ZEPHYR_CROWN_ID);
  const shots=stockRoutes[h.number-1];let from=h.tee;
  assert(shots.length<=h.par-2,h.name);
  for(const [club,spin,x,z] of shots){
   const r=simulate({from,target:[x,z],club:bag(club),spin,curve:0,skills:skill,weather:calm});
   assert(['holed','stopped'].includes(r.result),h.name+' '+club);
   assert(['fairway','green'].includes(h.surface(...r.end)),h.name+' '+club+' dry route');
   from=r.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});


test('playable islands do not draw an opaque lid over fairways, bunkers or greens',()=>{
 const kit={worldMeshes,worldPalette,worldBounds};
 const flatTop=(vertices,y)=>vertices.every(p=>Math.abs(p[1]-y)<1e-8);
 let shelves=0, caps=0, backdropCaps=0;
 for(const h of course.holes){
  const emit=(dst,_c,_m,...points)=>dst.push(points);
  for(const p of h.worldProps.filter(q=>q.support||q.kind==='isle')){
   const art=buildParadeArt({hole:{...h,worldProps:[p],worldFalls:[],worldPools:[]},ground:h.surveyHeight,tri:emit},kit);
   const triangles=[...art.grounded,...art.backdrop];
   assert.ok(triangles.length>200,h.name+' retains the rock body');
   if(p.support){shelves++;caps+=triangles.filter(q=>flatTop(q,p.y+p.height)).length;}
   else backdropCaps+=triangles.filter(q=>flatTop(q,p.y+p.height)).length;
  }
 }
 assert.equal(shelves,86);
 assert.ok(backdropCaps>0,'scenery-only islets still have visible tops');
 assert.equal(caps,0,'playable terrain already supplies the top surface');
});

test('balls striking Zephyr stonework rebound, while a shot through an open arch clears it',async()=>{
 await loadCourse(ZEPHYR_CROWN_ID);
 const h=course.holes[0];selectHole(1,ZEPHYR_CROWN_ID);
 const p=h.worldProps.find(p=>p.kind==='arch'&&!p.backdrop);
 assert.ok(p,'first hole has an arch on the tee island');
 const turn=(u,v)=>[p.x+Math.cos(p.yaw)*u-Math.sin(p.yaw)*v,p.z+Math.sin(p.yaw)*u+Math.cos(p.yaw)*v];
 const shot=simulate({from:h.tee,target:turn(-4.5*p.w/11.2,-.5),club:collisionTestClubs[0],
  skills:skill,weather:calm,spin:0,curve:0});
 assert.ok(shot.events.some(e=>e.kind==='building'&&e.buildingId===p.id),'solid stone column must deflect a ball');
 const sweep=zephyrStructureSweep([p],h.height,.02135);
 const cast=(u,y)=>{const a=turn(u,-p.d),b=turn(u,p.d);return sweep([a[0],y,a[1]],[b[0],y,b[1]]);};
 assert.equal(cast(0,p.y+p.height*.28),null,'opening is not a giant invisible wall');
 assert.equal(cast(p.w*.30,p.y+p.height*.28)?.id,p.id);
 assert.equal(cast(p.w*.30,p.y+p.height+1),null,'a shot above the roof clears it');
});

test('each mapped Zephyr architecture kind has a reachable solid component, no airship or cliff collision',()=>{
 const seen=new Set();
 for(const h of course.holes)for(const p of h.worldProps){
  const sweep=zephyrStructureSweep([p],h.height,.02135);
  const y=p.y+p.height*.025, dx=p.w, dz=p.d;
  const hit=sweep([p.x-dx,y,p.z],[p.x+dx,y,p.z])??sweep([p.x,y,p.z-dz],[p.x,y,p.z+dz]);
  if(zephyrStructureKinds.includes(p.kind)){assert.equal(hit?.id,p.id,h.name+' '+p.kind);seen.add(p.kind);}
  else assert.equal(hit,null,h.name+' '+p.kind);
 }
 assert.deepEqual([...seen].sort(),[...zephyrStructureKinds].sort());
});
