import test from 'node:test';
import assert from 'node:assert/strict';
import {createVerdigrisBasin,VERDIGRIS_BASIN_ID} from '../courses/verdigris-basin.mjs';
import {worldBounds,worldLods,worldMeshes,worldPalette} from '../verdigris-basin-meshes.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';

const course=createVerdigrisBasin();
const shots=(from,target,club,spin)=>simulate({
 from,target,club:starterClubs.find(c=>c.name===club),spin,curve:0,
 skills:{power:45,control:46,curve:0,spin:40},weather:{side:0,tail:0,wet:0},
});

test('Verdigris Basin has an original 18-hole par-72 routing across six districts',()=>{
 assert.equal(course.id,VERDIGRIS_BASIN_ID);
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.equal(new Set(course.holes.map(h=>h.name)).size,18);
 assert.equal(new Set(course.holes.map(h=>h.district)).size,6);
 assert.deepEqual([3,4,5].map(par=>course.holes.filter(h=>h.par===par).length),[4,10,4]);
 const sectors=[];
 for(const h of course.holes){
  const label=h.name;
  assert.equal(h.surface(...h.tee),'tee',label);
  assert.equal(h.surface(...h.pin),'green',label);
  assert.deepEqual(h.route[0],h.tee,label);
  assert.deepEqual(h.route.at(-1),h.pin,label);
  assert(h.route.some(([x])=>Math.abs(x)>8),label+' asymmetric routing');
  assert(h.worldProps.length>25,label);
  assert(h.worldFalls.length>=2,label);
  assert(h.worldPools.length>=9,label);
  assert(!h.scenery().polygons.some(p=>p.kind==='water'),label+' no double-rendered ordinary water');
  const crossing=h.worldPools.find(p=>p.type==='crossing');
  if(crossing)sectors.push(h.district);
  for(const [x,z] of [[3,0],[-3,0],[0,3],[0,-3]].map(([x,z])=>[h.pin[0]+x,h.pin[1]+z])){
   assert.equal(h.surface(x,z),'green',label);
   assert(Math.abs(h.height(x,z)-h.height(...h.pin))<.08,label+' readable green');
  }
 }
 assert.equal(sectors.length,11);
 assert.equal(new Set(sectors).size,6);
});

test('open pools exactly mirror real hazards and all waterfall cards have dry seats and receiving water',()=>{
 for(const h of course.holes){
  for(const p of h.worldPools){
   const label=h.name+' '+p.type;
   assert.equal(h.surface(p.x,p.z),'water',label);
   assert(h.height(p.x,p.z)<p.level-.4,label);
   assert.equal(p.outline.length,36,label);
   for(let j=0;j<p.outline.length;j++){
    const a=p.outline[j],b=p.outline[(j+1)%p.outline.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    for(const f of [.18,.52,.985]){
     const x=p.x+(mid[0]-p.x)*f,z=p.z+(mid[1]-p.z)*f;
     assert.equal(h.surface(x,z),'water',label+' submerged');
     assert(h.height(x,z)<p.level-.4,label+' bed is below the water plane');
    }
    const x=p.x+(mid[0]-p.x)*1.023,z=p.z+(mid[1]-p.z)*1.023;
    assert.notEqual(h.surface(x,z),'water',label+' bank remains dry');
   }
  }
  for(const f of h.worldFalls){
   assert(f.top-f.bottom>4.5,h.name);
   assert.equal(h.surface(f.x,f.z),'water',h.name);
   assert(h.worldPools.some(p=>p.type==='plunge'&&p.x===f.x&&p.level===f.bottom),h.name);
   assert(h.worldProps.some(p=>p.kind==='fallwall'&&p.x===f.x&&Math.abs(p.z-f.fromZ)<p.d*.49),h.name);
  }
 }
});

test('Blender meshes and LODs are indexed inside their bounds and fit grounded scenery outside play',()=>{
 const propKeys=new Set();
 const pick=(fn,j)=>fn[j%3];
 let full=0, reduced=0;
 for(const [k,[xyz,groups]] of Object.entries(worldMeshes)){
  const [loX,loY,loZ,hiX,hiY,hiZ]=worldBounds[k],min=[loX,loY,loZ],max=[hiX,hiY,hiZ];
  assert(loX<0&&loY===0&&loZ<0&&hiX>0&&hiY>0&&hiZ>0,k);
  assert(Math.abs(hiX+loX)<=.00101&&Math.abs(hiZ+loZ)<=.00101,k);
  for(const entry of [[xyz,groups],worldLods[k]]){
   const [coords,batches]=entry;
   assert(coords.length%3===0&&coords.length>100,k);
   for(let j=0;j<coords.length;j++){
    const x=coords[j]*.001;
    assert(x>=pick(min,j)-.00001&&x<=pick(max,j)+.00001,k);
   }
   for(const [ink,indices] of batches){
    assert(worldPalette[ink].length===4&&indices.length%3===0,k);
    assert(indices.every(i=>i>=0&&i<coords.length/3),k);
   }
  }
  full+=groups.reduce((n,[,ix])=>n+ix.length/3,0);
  reduced+=worldLods[k][1].reduce((n,[,ix])=>n+ix.length/3,0);
 }
 assert(reduced<full*.37,{full,reduced});
 for(const h of course.holes)for(const p of h.worldProps){
  propKeys.add(p.kind);assert(Number.isFinite(p.y)&&p.w>0&&p.d>0&&p.height>0,h.name);
  assert([0,Math.PI].includes(p.yaw),h.name);
  for(let j=0;j<=4;j++)for(let k=0;k<=4;k++){
   const x=p.x+p.w*(j/4-.5),z=p.z+p.d*(k/4-.5);
   assert.equal(h.surface(x,z),'out',h.name+' '+p.kind);
   assert(Math.abs(h.height(x,z)-p.y)<1e-8,h.name+' ungrounded '+p.kind);
  }
 }
 assert.deepEqual([...propKeys].sort(),Object.keys(worldMeshes).sort());
});

// Verified landing-to-landing using production physics, not map distances.
const regulationRoutes=[
 [["Driver",0,9.75,228],["6-iron",65,-16,336]],
 [["Driver",65,-34.78,228],["6-iron",65,2,326]],
 [["7-iron",65,9,160]],
 [["3-wood",65,-29.97,188],["3-wood",65,41,482],["Sand wedge",65,37,476]],
 [["Driver",65,41.01,228],["6-iron",65,25,366]],
 [["6-iron",65,-14,173]],
 [["Driver",0,33.07,228],["6-iron",65,6,337]],
 [["Driver",65,-50.36,220],["3-wood",-40,0.46,434],["Sand wedge",65,24,484]],
 [["Driver",65,34.24,228],["6-iron",0,-4,347]],
 [["Driver",-40,-52.23,212],["5-iron",65,-6,365]],
 [["5-iron",65,20,165]],
 [["3-wood",65,23.63,228],["3-wood",-40,-23.63,423.03],["8-iron",65,-42,500]],
 [["Driver",65,-19.96,228],["7-iron",65,13,325]],
 [["Driver",65,-10,310],["6-iron",65,-19,349]],
 [["4-hybrid",65,4,185]],
 [["Driver",-40,-29.54,228],["3-wood",65,-12.52,437.13],["9-iron",65,27,501]],
 [["Driver",65,34.29,228],["6-iron",65,-7,356]],
 [["Driver",65,42.87,228],["6-iron",65,5,375]]
];

test('every Verdigris green is reachable in regulation with starter clubs and no hazards',async()=>{
 const {holes}=await loadCourse(VERDIGRIS_BASIN_ID);
 for(const h of holes){
  selectHole(h.number,VERDIGRIS_BASIN_ID);
  let from=h.tee;
  const route=regulationRoutes[h.number-1];
  assert(route.length<=h.par-2,h.name);
  for(const [club,spin,x,z] of route){
   const shot=shots(from,[x,z],club,spin);
   assert(['stopped','holed'].includes(shot.result),h.name+' '+club);
   assert(['fairway','rough','green'].includes(h.surface(...shot.end)),h.name+' '+club);
   from=shot.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});

test('direct hits on a cross-course water hazard trigger an actual playable penalty',async()=>{
 const {holes}=await loadCourse(VERDIGRIS_BASIN_ID);
 const h=holes[2];
 selectHole(h.number,VERDIGRIS_BASIN_ID);
 const p=h.worldPools.find(p=>p.type==='crossing');
 const s=shots(h.tee,[p.x,p.z],'Pitching wedge',0);
 assert.equal(s.result,'water');
 assert(s.events.some(e=>e.kind==='water'));
 assert.notEqual(h.surface(...s.end),'water');
});
