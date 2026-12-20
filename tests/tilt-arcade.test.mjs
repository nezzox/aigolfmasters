import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {paradeStructureSweep} from '../parade-structure-collision.mjs';
import {weatherForVenue} from '../weather.mjs';
import {convexPrismSweep} from '../city-collision.mjs';

const id='tilt-arcade';
const skills={power:13,control:15,curve:11,spin:11},weather={side:0,tail:0,wet:0};
const club=n=>starterClubs.find(c=>c.name===n);
const playableLines=[
 [["Gap wedge",0,55,-13,73]],
 [["Gap wedge",0,55,14,84]],
 [["7-iron",0,24,-13,141.04]],
 [["Lob wedge",0,55,-10,56]],
 [["Gap wedge",-48,24,3,92.26]],
 [["4-hybrid",0,55,15,174.71]],
 [["Lob wedge",48,55,17,51.230000000000004]],
 [["Gap wedge",0,55,-16,82]],
 [["8-iron",0,55,-12,129.21]],
 [["Lob wedge",0,55,8,48]],
 [["Gap wedge",0,55,-14,86]],
 [["4-hybrid",-48,24,6,152]],
 [["Gap wedge",0,55,15,88.26]],
 [["Lob wedge",0,55,-8,58.230000000000004]],
 [["7-iron",0,55,-14,141.04]],
 [["Lob wedge",0,55,10,58.230000000000004]],
 [["Gap wedge",0,55,-11,78]],
 [["3-wood",32,24,21,186]],
];

test('all boards are distinct, calm and have a regulation route with the starter bag',async()=>{
 const c=await loadCourse(id);
 assert.equal(c.holes.length,18);
 assert.equal(c.holes.reduce((a,h)=>a+h.par,0),60);
 for(const h of c.holes){
  selectHole(h.number,id);
  assert.deepEqual(weatherForVenue(h,42,60000),{side:0,tail:0,gust:0,rain:0,wet:0});
  assert.equal(h.surface(...h.tee),'tee');assert.equal(h.surface(...h.pin),'green');
  assert(h.worldProps.some(p=>p.inPlay&&['rail','bumper','flipper'].includes(p.kind)),h.name);
  const shots=playableLines[h.number-1];assert(shots.length<=h.par-2);
  let from=h.tee;
  for(const [name,curve,spin,x,z] of shots){
   const b=simulate({from,target:[x,z],club:club(name),curve,spin,skills,weather});
   assert(['holed','stopped'].includes(b.result),h.name);
   assert(['fairway','green','rough','heavy','sand','tee'].includes(h.surface(...b.end)),h.name);
   from=b.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});

test('rubber bank shots on multiple boards hit a visible component and still reach the green',async()=>{
 const c=await loadCourse(id);
 for(const [number,name,target] of [[4,'Driver',[-13,38.22]],[5,'Pitching wedge',[1.92,73.77]],[8,'Pitching wedge',[-11,60.96]],[10,'3-wood',[4,31.94]]]){
  const h=c.holes[number-1];selectHole(number,id);
  const input={from:h.tee,target,club:club(name),curve:0,spin:0,skills,weather};
  const real=simulate(input),forecast=simulate(input,{summaryOnly:true});
  const hit=real.events.find(r=>r.contact==='rubber');assert(h.worldProps.find(p=>p.id===hit?.stoneId),h.name);
  assert.equal(h.surface(...real.end),'green',h.name);
  assert.deepEqual(forecast.end,real.end);
  assert.equal(forecast.result,real.result);
 }
 const first=c.holes[0];selectHole(1,id);
 const direct=simulate({from:first.tee,target:first.pin,club:club('Driver'),curve:0,spin:0,skills,weather});
 assert(direct.events.some(e=>first.worldProps.find(p=>p.kind==='target'&&p.id===e.buildingId)));
});

test('each installed footprint sits on the deck and collides without an invisible outer box',async()=>{
 const c=await loadCourse(id);let count=0;
 for(const h of c.holes)for(const p of h.worldProps){
  const at=(x,y,z)=>[p.x+x*p.cs-z*p.sn,p.y+y,p.z+x*p.sn+z*p.cs];
  for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
   const [x,y,z]=at((i/8-.5)*p.w,0,(j/8-.5)*p.d);
   assert(Math.abs(h.height(x,z)-y)<1e-8,h.name+' '+p.kind+' ground');
   assert(!['green','tee','sand'].includes(h.surface(x,z)),h.name+' '+p.kind+' overlap');
  }
  const sweep=paradeStructureSweep({...h,worldProps:[p]},h.height,.02135);
  for(const [a,b] of [[at(-p.w,p.height*.14,0),at(p.w,p.height*.14,0)],[at(0,p.height*.14,-p.d),at(0,p.height*.14,p.d)]]){
   const hit=sweep(a,b);
   assert.equal(hit?.id,p.id,h.name+' '+p.kind+' collision');
   assert(Math.abs(Math.hypot(...hit.normal)-1)<1e-8);
  }
  assert.equal(sweep(at(-p.w,p.height+.14,0),at(p.w,p.height+.14,0)),null);
  assert.equal(sweep(at(-p.w,p.height*.14,p.d*.5+.1),at(p.w,p.height*.14,p.d*.5+.1)),null);
  count++;
 }
 assert(count>=275);
});

test('an angled convex rail reflects from its bevel, not from a phantom AABB corner',()=>{
 const shape=[[-1,-1],[.5,-1],[1,-.5],[1,1],[-1,1]];
 const hit=convexPrismSweep(shape,0,1.3,0);
 assert.equal(hit([.95,.5,-2],[.95,.5,-.88]),null);
 const normal=hit([.95,.5,-2],[.95,.5,0]).normal;
 assert(Math.abs(normal[0]-Math.SQRT1_2)<1e-8&&Math.abs(normal[2]+Math.SQRT1_2)<1e-8);
});
