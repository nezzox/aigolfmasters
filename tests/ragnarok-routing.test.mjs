import test from 'node:test';
import assert from 'node:assert/strict';
import {RAGNAROK_ID,createRagnarok} from '../courses/ragnarok.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';
import {simulate} from '../golf.mjs';

const course=createRagnarok();
const odds={power:45,control:46,curve:0,spin:40};
const calm={side:0,tail:0,wet:0};
const bag=name=>starterClubs.find(c=>c.name===name);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

test('Ragnarök is a full 18-hole par-72 course with narrow continuous fairway routing',()=>{
 assert.equal(course.id,RAGNAROK_ID);
 assert.equal(course.name,'Ragnarök');
 assert.equal(course.holes.length,18);
 assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
 assert.equal(course.holes.reduce((n,h)=>n+h.length,0),6202);
 assert.equal(new Set(course.holes.map(h=>h.name)).size,18);
 assert.equal(new Set(course.holes.map(h=>h.district)).size,6);
 assert.equal(course.holes.filter(h=>h.par===3).length,4);
 assert.equal(course.holes.filter(h=>h.par===5).length,4);
 let minWidth=Infinity,maxWidth=0;
 for(const h of course.holes){
  const prefix=h.number+' '+h.name;
  assert.equal(h.theme,'ragnarok');
  assert.equal(h.surface(...h.tee),'tee',prefix);
  assert.equal(h.surface(...h.pin),'green',prefix);
  assert.deepEqual(h.route[0],h.tee);
  assert.deepEqual(h.route.at(-1),h.pin);
  const banks=[];
  for(const [x,z] of h.route.slice(4,-4)){
   assert.equal(h.surface(x,z),'fairway',prefix+' centre is dry');
   let left=0,right=0;
   while(h.surface(x-left,z)==='fairway'&&left<24)left+=.10;
   while(h.surface(x+right,z)==='fairway'&&right<24)right+=.10;
   const width=left+right;
   assert(width>=6&&width<=17.5,prefix+' fairway width '+width);
   minWidth=Math.min(minWidth,width);maxWidth=Math.max(maxWidth,width);
   // Numerical slope of actual play height, not just colored art.
   banks.push((h.height(x+1.5,z)-h.height(x-1.5,z))/3);
  }
  assert(banks.some(g=>g>.14)&&banks.some(g=>g<-.14),prefix+' lateral banks in both directions');
  for(const off of [[3,0],[-3,0],[0,3],[0,-3]]){
   const q=h.pin.map((v,k)=>v+off[k]);
   assert.equal(h.surface(...q),'green',prefix);
   assert(Math.abs(h.height(...q)-h.height(...h.pin))<.09,prefix+' readable putt slope');
  }
  const cover=h.scenery().polygons;
  for(const kind of ['tee','green','fairway','rough','scrub','sand'])assert(cover.some(p=>p.kind===kind),prefix+' missing map terrain '+kind);
  assert(!cover.some(p=>p.kind==='water'),prefix+' prevents ordinary lake reflections/foam');
 }
 assert(minWidth<9&&maxWidth>14,'variation from narrow necks to placement shelves');
});

test('each molten polygon matches the true water hazard and usable terrain stays clear',()=>{
 const ids=new Set();
 let flow=0,pockets=0;
 for(const h of course.holes){
  assert(h.lavaPools.filter(x=>x.kind==='flow').length>=2,h.name);
  assert(h.lavaPools.filter(x=>x.kind==='pocket').length>=8,h.name);
  for(const p of h.lavaPools){
   const label=h.name+' '+p.id;
   assert(!ids.has(p.id),label);ids.add(p.id);
   assert(Number.isFinite(p.level));
   assert.equal(h.mappedAt(p.x,p.z),'water',label);
   assert.equal(h.surface(p.x,p.z),'water',label);
   assert(h.height(p.x,p.z)<p.level,label);
   const area=p.outline.reduce((a,next,j)=>{
    const prev=p.outline[(j+1)%p.outline.length];return a+next[0]*prev[1]-prev[0]*next[1];
   },0);
   assert(area>0,label+' contour orientation');
   for(let j=0;j<p.outline.length;j++){
    const a=p.outline[j],b=p.outline[(j+1)%p.outline.length];
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    for(const factor of [.2,.58,.97]){
     const x=p.x+(mid[0]-p.x)*factor,z=p.z+(mid[1]-p.z)*factor;
     assert.equal(h.surface(x,z),'water',label+' molten in-bounds point');
     assert(h.height(x,z)<=p.level-.20,label+' terrain is seated below lava');
    }
    const xx=p.x+(mid[0]-p.x)*1.025,zz=p.z+(mid[1]-p.z)*1.025;
    assert.equal(h.surface(xx,zz),'out',label+' dry ash skirt');
   }
   for(const [x,z] of p.bubbles)assert.equal(h.surface(x,z),'water',label+' animated bubble must stay inside the lava');
   if(p.kind==='flow')flow++;
   else pockets++;
  }
 }
 assert(flow>=50&&pockets>=270,{flow,pockets});
});

test('burnt props and cinders have fully supported, dry footprints outside playable turf',()=>{
 const variants=new Set(),ids=new Set();
 for(const h of course.holes){
  assert(h.volcanicProps.length>=25&&h.emberVents.length>=2,h.name);
  for(const p of h.volcanicProps){
   variants.add(p.kind);assert(!ids.has(p.id));ids.add(p.id);
   assert(Number.isFinite(p.y)&&p.w>0&&p.d>0&&p.height>0,h.name);
   assert([0,Math.PI].includes(p.yaw));
   const [x0,x1,z0,z1]=h.bounds;
   assert(p.x-p.w/2>x0&&p.x+p.w/2<x1&&p.z-p.d/2>z0&&p.z+p.d/2<z1);
   const nx=Math.ceil(p.w*1.6),nz=Math.ceil(p.d*1.6);
   for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
    const x=p.x+p.w*(k/nx-.5),z=p.z+p.d*(j/nz-.5);
    assert.equal(h.surface(x,z),'out',h.name+' '+p.kind);
    assert(Math.abs(h.height(x,z)-p.y)<1e-8,h.name+' '+p.kind+' floated or buried');
   }
  }
  for(const vent of h.emberVents)assert.equal(h.surface(vent.x,vent.z),'out');
 }
 assert.equal(variants.size,6);
 assert(ids.size>900);
});

test('molten strikes give the normal hazard result and a dry relief position',async()=>{
 const {holes}=await loadCourse(RAGNAROK_ID);
 let hits=0;
 for(const h of holes){
  selectHole(h.number,RAGNAROK_ID);
  const first=h.lavaPools.find(p=>p.kind==='flow');
  const from=h.tee, target=[first.x,first.z], club=dist(from,target)<100?bag('Pitching wedge'):bag('7-iron');
  const s=simulate({from,target,club,spin:0,curve:0,skills:odds,weather:calm});
  assert.equal(s.result,'water',h.name+' molten penalty');
  assert(s.events.some(e=>e.kind==='water'));
  assert.notEqual(h.surface(...s.end),'water',h.name+' provides dry relief');
  hits++;
 }
 assert.equal(hits,18);
});

// Real landing-to-landing routes, found and verified with the production
// ball simulator, the starter bag and nominal conditions. A missed roll or
// shot shape can still punish the player; the lava never forces a penalty.
const routes=[
 [['Driver',65,-19.08,228],['6-iron',65,0,323]],
 [['Driver',65,39.19,204],['5-iron',65,11,355]],
 [['6-iron',65,4,148]],
 [['Driver',-40,-24.69,228],['3-wood',-40,51,442],['Gap wedge',65,42,466]],
 [['Driver',65,6.22,228],['8-iron',65,-15,312]],
 [['6-iron',65,-4,160]],
 [['Driver',65,-19.36,228],['6-iron',65,22,345]],
 [['Driver',65,35.63,228],['3-wood',65,-40,497],['Sand wedge',65,-31,485]],
 [['Driver',65,47.68,204],['6-iron',65,15,359]],
 [['Driver',65,-29.85,228],['6-iron',65,-2,326]],
 [['5-iron',65,10,175]],
 [['Driver',65,29.55,228],['3-wood',65,-22.58,398.36],['7-iron',65,-48,484]],
 [['Driver',0,-24.82,212],['6-iron',65,5,333]],
 [['Driver',-40,46.18,228],['7-iron',65,-3,352]],
 [['4-hybrid',65,3,188]],
 [['Driver',0,-46.81,228],['3-wood',65,28,481],['8-iron',65,35,498]],
 [['Driver',65,44.57,220],['4-hybrid',65,-8,375]],
 [['Driver',-40,-30.8,228],['5-iron',65,12,389]],
];
test('all 18 greens are reachable in regulation without penalty using starter clubs',async()=>{
 const {holes}=await loadCourse(RAGNAROK_ID);
 for(const h of holes){
  selectHole(h.number,RAGNAROK_ID);
  let from=h.tee;
  const shots=routes[h.number-1];
  assert(shots.length<=h.par-2,h.name);
  for(const [name,spin,x,z] of shots){
   const ball=simulate({from,target:[x,z],club:bag(name),spin,curve:0,skills:odds,weather:calm});
   assert(['holed','stopped'].includes(ball.result),h.name+' '+name);
   assert(['fairway','rough','green'].includes(h.surface(...ball.end)),h.name+' '+name+' dry playing lie');
   from=ball.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});
