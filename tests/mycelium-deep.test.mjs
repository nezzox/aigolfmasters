import test from 'node:test';
import assert from 'node:assert/strict';
import {MYCELIUM_DEEP_ID,createMyceliumDeep} from '../courses/mycelium-deep.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {makeSurveyFlyover} from '../course-flight.mjs';
import {worldBounds,worldMeshes,worldPalette} from '../mycelium-deep-meshes.mjs';

const course=createMyceliumDeep(),{holes}=course;
const label=h=>h.number+' '+h.name;
const skills={power:13,control:15,curve:11,spin:11};
const weather={side:0,tail:0,wet:0};
const bag=new Map(starterClubs.map(c=>[c.name,c]));

test('Mycelium Deep has eighteen independently routed holes, six districts and tiered fairways',()=>{
 assert.equal(course.id,MYCELIUM_DEEP_ID);
 assert.equal(holes.length,18);
 assert.equal(holes.reduce((sum,h)=>sum+h.par,0),72);
 assert.equal(holes.reduce((sum,h)=>sum+h.length,0),6084);
 assert.equal(new Set(holes.map(h=>h.district)).size,6);
 assert.equal(new Set(holes.map(h=>h.name)).size,18);
 for(const h of holes){
  assert.equal(h.surface(...h.tee),'tee',label(h));
  assert.equal(h.surface(...h.pin),'green',label(h));
  let banks=[];
  for(const [x,z] of h.route.slice(4,-4)){
   assert.equal(h.surface(x,z),'fairway',label(h));
   banks.push((h.height(x+1.5,z)-h.height(x-1.5,z))/3);
   let a=0,b=0;
   while(h.surface(x-a,z)==='fairway'&&a<22)a+=.25;
   while(h.surface(x+b,z)==='fairway'&&b<22)b+=.25;
   assert(a+b>=12&&a+b<=23,label(h)+' narrow tactical width');
  }
  assert(banks.some(x=>x<-.087)&&banks.some(x=>x>.087),label(h)+' both banking directions');
  assert(!h.scenery().polygons.some(p=>p.kind==='water'),label(h)+' custom water cannot also render native water');
 }
});

test('pools use exact physical boundaries, and each sculpted ground prop stays fully seated off the play line',()=>{
 const ids=new Set(),variants=new Set();
 for(const h of holes){
  assert(h.worldPools.filter(p=>p.kind==='flow').length>0,label(h));
  for(const p of h.worldPools){
   assert(!ids.has(p.id));ids.add(p.id);
   assert.equal(h.mappedAt(p.x,p.z),'water');
   for(let j=0;j<p.outline.length;j++){
    const a=p.outline[j],b=p.outline[(j+1)%p.outline.length];
    const x=(a[0]+b[0])/2-p.x,z=(a[1]+b[1])/2-p.z;
    for(const t of [.4,.9,.988]){
     const q=[p.x+x*t,p.z+z*t];
     assert.equal(h.surface(...q),'water',label(h)+' physical pool interior');
     assert(h.height(...q)<p.level-.48,label(h)+' water above carved bed');
    }
    assert.equal(h.surface(p.x+x*1.012,p.z+z*1.012),'out',label(h)+' dry pool rim');
   }
  }
  for(const p of h.worldProps){
   variants.add(p.kind);assert(!ids.has(p.id));ids.add(p.id);
   assert([p.x,p.z,p.w,p.d,p.height,p.y,p.yaw].every(Number.isFinite));
   assert(p.w>0&&p.d>0&&p.height>0);
   if(p.anchor==='fixed')continue;
   for(let i=0;i<=Math.ceil(p.w/.7);i++)for(let j=0;j<=Math.ceil(p.d/.7);j++){
    const x=p.x+(i/Math.ceil(p.w/.7)-.5)*p.w,z=p.z+(j/Math.ceil(p.d/.7)-.5)*p.d;
    assert.equal(h.surface(x,z),'out',label(h)+' '+p.kind+' outside play and water');
    assert(Math.abs(h.height(x,z)-p.y)<1e-8,label(h)+' '+p.kind+' neither floats nor buries');
   }
  }
 }
 assert.equal(variants.size,10);
 assert(ids.size>900);
});

test('each continuous Blender ceiling encloses the entire flight and waterfall crests are physically connected',()=>{
 for(const h of holes){
  const roof=h.worldProps.find(p=>p.kind==='roof');
  assert(roof&&roof.anchor==='fixed'&&roof.noShadow,label(h));
  assert.equal(h.worldProps.filter(p=>p.anchor==='fixed').length,1,label(h));
  const flyover=makeSurveyFlyover(h.route,h.height);
  for(let i=0;i<=48;i++){
   const {eye:[x,y,z]}=flyover(i/48);
   assert(Math.abs(x-roof.x)<roof.w*.5&&Math.abs(z-roof.z)<roof.d*.5,label(h)+' camera remains below ceiling footprint');
   assert(y<roof.y-1.5,label(h)+' clearance below the lowest possible stalactite');
  }
  assert(h.worldFalls.length>=1,label(h));
  for(const f of h.worldFalls){
   assert.equal(h.surface(f.x,f.z),'water',label(h)+' splash point in water');
   assert(f.top>roof.y+roof.height,label(h)+' fall extends through the ceiling');
   const pool=h.worldPools.find(p=>Math.abs(p.level+.08-f.bottom)<1e-10);
   assert(pool&&f.top>f.bottom&&f.width>2,label(h)+' coherent depth and waterfall base');
  }
 }
});

test('all original Blender objects have dense indexed geometry and true Y-up bounds',()=>{
 assert.equal(Object.keys(worldMeshes).length,10);
 let count=0;
 for(const [key,[xyz,groups]] of Object.entries(worldMeshes)){
  assert(xyz.length>=1700&&xyz.length%3===0,key);
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=0;i<xyz.length;i++){
   assert(Number.isInteger(xyz[i]),key);
   const v=xyz[i]*.001,j=i%3;
   bounds[j]=Math.min(bounds[j],v);bounds[3+j]=Math.max(bounds[3+j],v);
  }
  assert.deepEqual(bounds,worldBounds[key],key);
  assert.equal(bounds[1],0,key);
  assert(Math.abs(bounds[0]+bounds[3])<=.00101&&Math.abs(bounds[2]+bounds[5])<=.00101,key);
  for(const [material,indices] of groups){
   assert(worldPalette[material]&&indices.length%3===0,key);
   assert(indices.every(i=>Number.isInteger(i)&&i>=0&&i<xyz.length/3),key);
   count+=indices.length/3;
  }
 }
 assert(count>45000);
 assert(worldPalette.filter(p=>p[3]===45).length>=5);
});

// Real starter-bag landing-to-landing traces on the production simulator.
const routes=[
 [["Driver",-40,21.07,215.92],["9-iron",65,33,327]],
 [["Driver",65,48.4,215.92],["9-iron",65,32,316]],
 [["7-iron",65,9,146]],
 [["Driver",-40,-31.48,215.92],["3-wood",65,1.69,399.01],["Gap wedge",65,39,464]],
 [["Driver",65,39.28,215.92],["6-iron",65,10.5,342]],
 [["4-hybrid",65,-5.5,158]],
 [["Driver",65,-27.66,215.92],["Lob wedge",65,-17,296]],
 [["Driver",65,35.25,215.92],["3-wood",65,12.64,410.4],["Gap wedge",65,-18,475]],
 [["Driver",65,-16.95,215.92],["7-iron",65,18,352]],
 [["Driver",65,32.33,215.92],["9-iron",65,29,338]],
 [["4-hybrid",95,3,183]],
 [["Driver",65,-32.48,215.92],["3-wood",65,22.33,414.39],["Gap wedge",65,42,484]],
 [["Driver",65,30.6,215.92],["9-iron",65,-5,324]],
 [["Driver",65,-37.64,215.92],["6-iron",65,-9,351]],
 [["4-hybrid",65,-18.5,155]],
 [["Driver",65,33.42,215.92],["3-wood",65,-6.58,423.38],["Gap wedge",65,-34,491]],
 [["Driver",65,-43.53,215.92],["6-iron",-40,3,365]],
 [["Driver",65,33.48,215.92],["6-iron",65,6,381]],
];
test('the starter bag can reach all eighteen greens in regulation with real shot physics',async()=>{
 const active=await loadCourse(MYCELIUM_DEEP_ID);
 for(const h of active.holes){
  selectHole(h.number,MYCELIUM_DEEP_ID);
  const shots=routes[h.number-1];assert.equal(shots.length,h.par-2,label(h));
  let from=h.tee;
  for(const [name,spin,x,z] of shots){
   const b=simulate({from,target:[x,z],club:bag.get(name),spin,curve:0,skills,weather});
   assert(['stopped','holed'].includes(b.result),label(h)+' '+name+' dry result');
   assert(['fairway','rough','green'].includes(h.surface(...b.end)),label(h)+' '+name+' playable lie');
   from=b.end;
  }
  assert.equal(h.surface(...from),'green',label(h));
 }
});
