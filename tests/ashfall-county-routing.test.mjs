import test from 'node:test';
import assert from 'node:assert/strict';
import {ASHFALL_COUNTY_ID,createAshfallCounty} from '../courses/ashfall-county.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';
import {simulate} from '../golf.mjs';

const course=createAshfallCounty();
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const overlap=(a,b,margin=0)=>Math.abs(a.x-b.x)*2<a.w+b.w+margin*2&&Math.abs(a.z-b.z)*2<a.d+b.d+margin*2;
test('Ashfall County is 18 different authored holes, 6 districts, par 72 and 6705 m',()=>{
 const holes=course.holes;
 assert.equal(course.id,ASHFALL_COUNTY_ID);
 assert.equal(holes.length,18);
 assert.equal(new Set(holes.map(h=>h.name)).size,18);
 assert.equal(new Set(holes.map(h=>h.district)).size,6);
 assert.equal(holes.reduce((sum,h)=>sum+h.par,0),72);
 assert.equal(holes.reduce((sum,h)=>sum+h.length,0),6705);
 assert.equal(holes.filter(h=>h.par===3).length,4);
 assert.equal(holes.filter(h=>h.par===5).length,4);
 const elevation=holes.map(h=>h.height(...h.pin)-h.height(...h.tee));
 assert(Math.min(...elevation)<=-18);
 assert(Math.max(...elevation)>=25);
 for(const h of holes){
  assert.equal(h.theme,'ashfall');
  assert.equal(h.surface(...h.tee),'tee');
  assert.equal(h.surface(...h.pin),'green');
  assert.deepEqual(h.route[0],h.tee);
  assert.deepEqual(h.route.at(-1),h.pin);
  const relief=h.route.map(p=>h.height(...p));
  assert(Math.max(...relief)-Math.min(...relief)>=14,h.name+' has distinct elevation');
  for(const [j,p] of h.route.entries()){
   assert.notEqual(h.surface(...p),'out',h.name);
   if(j===0)continue;
   const q=h.route[j-1];assert(p[1]>q[1],h.name);
   assert(Math.abs(h.height(...p)-h.height(...q))/dist(p,q)<.80,h.name+' grade at '+j);
  }
  for(const [dx,dz] of [[5,0],[-5,0],[0,5],[0,-5],[4,4],[-4,-4]]){
   const q=[h.pin[0]+dx,h.pin[1]+dz];
   assert.equal(h.surface(...q),'green',h.name);
   assert(Math.abs(h.height(...q)-h.height(...h.pin))<.17,h.name+' puttable apron');
  }
  for(const k of ['tee','green','fairway','rough','scrub','sand'])assert(h.scenery().polygons.some(p=>p.kind===k),h.name+' missing map outline '+k);
 }
});
test('full footprints of buildings, road slabs and props have clearance and flush terrain support',()=>{
 const ids=new Set(),variants=new Set();
 let samples=0;
 for(const h of course.holes){
  const scene=[...h.cityBlocks,...h.cityRoads,...h.cityProps];
  assert(h.cityBlocks.length>=8&&h.cityRoads.length>=1&&h.cityProps.length>=15,h.name+' scene coverage');
  assert.equal(h.cityBlocks.some(b=>b.role==='obstacle'),h.par>3,h.name);
  for(const [index,p] of scene.entries()){
   const context=h.name+' '+(p.variant??p.kind);
   variants.add(p.variant??p.kind);
   assert(!ids.has(p.id),context+' unique id');ids.add(p.id);
   assert(scene.slice(index+1).every(q=>!overlap(p,q,.6)),context+' free of intersections');
   assert(Number.isFinite(p.y)&&p.w>0&&p.d>0,context+' measurable placement');
   const [minX,maxX,minZ,maxZ]=h.bounds;
   assert(p.x-p.w/2>minX&&p.x+p.w/2<maxX&&p.z-p.d/2>minZ&&p.z+p.d/2<maxZ,context+' inside ground');
   const nx=Math.ceil(p.w*1.35),nz=Math.ceil(p.d*1.35);
   for(let j=0;j<=nz;j++)for(let q=0;q<=nx;q++){
    const x=p.x+(q/nx-.5)*p.w,z=p.z+(j/nz-.5)*p.d;
    assert.equal(h.surface(x,z),'out',context+' no intrusion over playable turf');
    assert(Math.abs(h.height(x,z)-p.y)<1e-8,context+' no floating or buried foundation');
    samples++;
   }
  }
 }
 assert.equal(variants.size,12);
 assert(samples>140000,samples);
});

// Intended placement and approach shots were selected with the same
// simulator as both game modes. All carry/roll grading is the live physics
// model rather than a separate reachability approximation for this course.
const routes=[
 [['3-wood',70,-54.24,179.11],['4-hybrid',70,-.14,315.78]],
 [['3-wood',70,63.73,165.56],['3-wood',70,14.3,305.17],['Pitching wedge',70,-4,365]],
 [['6-iron',70,9.84,151.44]],
 [['Driver',0,-64.01,205.17],['3-wood',70,29.46,351.22],['Driver',0,64.86,457.44]],
 [['Driver',0,16.56,222],['4-hybrid',70,-29,321]],
 [['3-wood',0,-13.48,158.89]],
 [['3-wood',70,-48.39,185.44],['4-hybrid',0,3.1,317.67]],
 [['Driver',70,54.9,167.33],['5-wood',70,2.12,288.33],['3-wood',0,-52.7,463.11],['6-iron',70,-53,490]],
 [['Driver',70,58.69,211],['4-hybrid',70,36.8,354.5]],
 [['Driver',0,-44.14,190.72],['3-wood',70,22.14,326.83],['7-iron',70,29,356]],
 [['Driver',0,17,131.22]],
 [['Driver',70,60.76,163.33],['3-wood',0,-21.77,320.67],['4-hybrid',70,-48.3,451.78],['9-iron',0,-41,478]],
 [['7-iron',70,-50.99,128.89],['3-wood',0,-4.07,304.44]],
 [['5-wood',70,61.14,163.33],['5-wood',0,20.01,301],['Sand wedge',70,-6,360]],
 [['Driver',70,7.1,171.92]],
 [['3-wood',70,-65.67,184.03],['3-wood',0,14.47,348.36],['4-hybrid',70,43,487]],
 [['Driver',70,59.12,203.39],['5-iron',0,20.64,359.22]],
 [['Driver',70,-66.36,207.08],['4-hybrid',70,-7.37,355.25],['Gap wedge',0,4,387]],
];
test('all 18 holes have a real no-penalty route; straight shortcuts collide or go out',async()=>{
 const {holes}=await loadCourse(ASHFALL_COUNTY_ID);
 const skills={power:45,control:46,curve:0,spin:40},weather={side:0,tail:0,wet:0};
 let impacts=0;
 for(const h of holes){
  selectHole(h.number,ASHFALL_COUNTY_ID);
  const common={curve:0,weather,skills};
  const shots=routes[h.number-1];
  assert(shots.length<=h.par-1);
  let stop=h.tee;
  for(const [j,[name,spin,x,z]] of shots.entries()){
   const club=starterClubs.find(c=>c.name===name);
   assert(club,name);
   const s=simulate({...common,from:stop,target:[x,z],club,spin});
   assert(s.result==='holed'||s.result==='stopped',h.name+' shot '+(j+1)+' '+s.result);
   assert(!s.events.some(e=>e.kind==='building'),h.name+' planned shot goes around collision');
   assert.equal(h.surface(...s.end),j===shots.length-1?'green':'fairway',h.name+' intended lie');
   stop=s.end;
  }
  if(h.par===3)continue;
  const direct=simulate({...common,from:h.tee,target:h.pin,club:starterClubs.find(c=>c.name==='Driver'),spin:0});
  assert.equal(direct.result,'out',h.name+' shortcut did not skip intended route');
  if(direct.events.some(e=>e.kind==='building'))impacts++;
 }
 assert(impacts>=12,impacts+' physical collisions');
});
