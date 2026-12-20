import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_CATALOG,loadCourse} from '../course.mjs';

const ID='stormglass-abbey';
const gradient=(h,x,z)=>{
 const q=.12;
 return Math.hypot((h.height(x+q,z)-h.height(x-q,z))/(2*q),(h.height(x,z+q)-h.height(x,z-q))/(2*q));
};
test('Stormglass is discoverable with 18 distinct, difficult but readable greens',async()=>{
 assert(COURSE_CATALOG.find(x=>x.id===ID&&x.creative&&x.status==='published'));
 const c=await loadCourse(ID);
 assert.equal(c.holes.length,18);
 assert.equal(c.holes.reduce((s,h)=>s+h.par,0),72);
 const profiles=new Set();
 for(const h of c.holes){
  const [x,z]=h.pin;
  assert.equal(h.mappedAt(...h.tee),'tee');assert.equal(h.mappedAt(x,z),'green');
  assert(gradient(h,x,z)<.043,h.name+' has a fair cup shelf');
  const g=[];
  for(let dz=-18;dz<=18;dz++)for(let dx=-14;dx<=14;dx++){
   if(h.mappedAt(x+dx,z+dz)==='green')g.push(gradient(h,x+dx,z+dz));
  }
  assert(g.filter(v=>v>=.073).length>=.15*g.length,h.name+' needs meaningful tiers');
  assert(Math.max(...g)<.19,h.name+' slope remains puttable');
  profiles.add(g.map(v=>v.toFixed(3)).join());
 }
 assert.equal(profiles.size,18);
});

test('All prop footprints and transition skirts stay grounded and outside play',async()=>{
 const c=await loadCourse(ID);
 for(const h of c.holes){
  assert(h.worldProps.some(p=>p.kind==='tower')&&h.worldProps.some(p=>p.kind==='wall'),h.name);
  for(const p of h.worldProps){
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
   const project=(u,v)=>[p.x+u*c-v*s,p.z+u*s+v*c];
   for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
    const u=p.w*(i/8-.5),v=p.d*(j/8-.5),q=project(u,v);
    assert(Math.abs(h.height(...q)-p.y)<1e-8,h.name+' unsupported '+p.id);
    for(const [a,b] of [q,project(u*(1+2*p.skirt/p.w),v*(1+2*p.skirt/p.d))])
     assert.equal(h.mappedAt(a,b),'out',h.name+' overlaps play');
   }
  }
  for(const p of h.worldPools){
   assert.equal(h.mappedAt(p.x,p.z),'water');
   assert(h.height(p.x,p.z)<p.level);
  }
 }
});

test('Every placed Blender object is solid along both axes and clear beside and above',async()=>{
 const {paradeStructureSweep}=await import('../parade-structure-collision.mjs');
 const {worldMeshes,worldBounds}=await import('../stormglass-abbey-meshes.mjs');
 const course=await loadCourse(ID);
 const shapes=new Set(),ids=new Set();
 for(const h of course.holes)for(const p of h.worldProps){
  assert(!ids.has(p.id));ids.add(p.id);shapes.add(p.kind);
  const local=(u,y,v)=>[p.x+u*p.cs-v*p.sn,p.y+y,p.z+u*p.sn+v*p.cs];
  const sweep=paradeStructureSweep({...h,worldProps:[p]},h.height,.02135);
  const y=p.height*.14;
  for(const [a,b] of [[local(-p.w,y,0),local(p.w,y,0)],[local(0,y,-p.d),local(0,y,p.d)]]){
   const hit=sweep(a,b);
   assert.equal(hit?.id,p.id,h.name+' '+p.kind+' must stop a ball from either side');
   assert(hit.t>0&&hit.t<.5&&Math.abs(Math.hypot(...hit.normal)-1)<1e-8);
  }
  for(const vector of [[p.height+.1,0],[y,p.d*.5+.10]]){
   assert.equal(sweep(local(-p.w,...vector),local(p.w,...vector)),null,h.name+' '+p.kind+' cannot block a clear ball');
  }
  const b=worldBounds[p.kind],points=worldMeshes[p.kind][0];
  assert(b.every(Number.isFinite)&&points.length>60);
 }
 assert.equal(shapes.size,5);assert(ids.size>=400);
});

test('Starter putter can hole short tap-ins from four sides of every cup',async()=>{
 const {selectHole}=await import('../course.mjs');
 const {simulate}=await import('../golf.mjs');
 const {starterClubs}=await import('../equipment.mjs');
 const c=await loadCourse(ID),club=starterClubs.find(c=>c.name==='Putter');
 for(const h of c.holes){
  selectHole(h.number,ID);
  for(const [u,v] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
   const from=[h.pin[0]+u,h.pin[1]+v];
   const shot={from,target:h.pin,club,spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{side:0,tail:0,wet:0}};
   assert([.92,1,1.08,1.16,1.28,1.35].some(pace=>simulate({...shot,pace}).result==='holed'),h.name+' readable pin shelf');
  }
 }
});

// Safe playtest lines for all holes, flown using the production simulator.
const lines=[
 [["Driver",55,-20.89576813450806,216],["9-iron",55,1,312]],
 [["Driver",55,41.97018280444856,209],["8-iron",55,-4,336]],
 [["6-iron",55,2,154]],
 [["Driver",55,-20.072371622842887,216],["3-wood",0,51.78046290897592,433.33693117425173],["Lob wedge",55,53,456]],
 [["Driver",55,32.33033282191077,230],["9-iron",55,-14,325]],
 [["7-iron",55,-2,149]],
 [["Driver",55,-27.271342583662342,230],["6-iron",55,25,341]],
 [["Driver",0,41.9136125906591,216],["3-wood",55,25.28955293167528,420.52602318736433],["Lob wedge",55,3,477]],
 [["Driver",55,-47.066939153548375,230],["7-iron",55,-11,356]],
 [["Driver",0,9.01707512638611,230],["9-iron",55,-28,314]],
 [["4-hybrid",55,-7,174]],
 [["Driver",55,-32.39633196918544,223],["3-wood",0,-0.8850627790631016,407.13939555705247],["Gap wedge",55,42,492]],
 [["5-wood",0,-33.952932249786045,230],["8-iron",55,17,324]],
 [["Driver",55,45.27528470830129,223],["8-iron",55,30,346]],
 [["4-hybrid",55,0,181]],
 [["Driver",0,-45.85072018970121,223],["3-wood",55,19.065638726429924,443.26676376162527],["Gap wedge",55,38,480]],
 [["Driver",55,42.446943468937874,195],["4-hybrid",55,7,362]],
 [["Driver",55,-12.147456245490552,195],["4-hybrid",55,28,365]],
];

test('All 18 holes have a penalty-free line to the green in regulation with starter clubs',async()=>{
 const {selectHole}=await import('../course.mjs');
 const {simulate}=await import('../golf.mjs');
 const {starterClubs}=await import('../equipment.mjs');
 const course=await loadCourse(ID);
 const skills={power:13,control:15,curve:11,spin:11},weather={side:0,tail:0,wet:0};
 for(const h of course.holes){
  const shots=lines[h.number-1];assert.equal(shots.length,h.par-2);
  selectHole(h.number,ID);
  let from=h.tee;
  for(const [name,spin,x,z] of shots){
   const b=simulate({from,target:[x,z],club:starterClubs.find(c=>c.name===name),spin,curve:0,skills,weather});
   assert(['stopped','holed'].includes(b.result),h.name);
   assert(['fairway','rough','green'].includes(h.surface(...b.end)),h.name);
   from=b.end;
  }
  assert.equal(h.surface(...from),'green',h.name);
 }
});

test('An actual tee shot rebounds from the wall in both forecast and replay',async()=>{
 const {selectHole}=await import('../course.mjs');
 const {simulate}=await import('../golf.mjs');
 const {starterClubs}=await import('../equipment.mjs');
 const c=await loadCourse(ID),h=c.holes[0];selectHole(1,ID);
 const p=h.worldProps.find(p=>p.id===9101301);
 const input={from:h.tee,target:[p.x*1.35,h.tee[1]+(p.z-h.tee[1])*1.35],club:starterClubs[0],
  spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{side:0,tail:0,wet:0}};
 const actual=simulate(input),forecast=simulate(input,{summaryOnly:true});
 assert(actual.events.some(e=>e.buildingId===p.id));
 assert.deepEqual(forecast.end,actual.end);
 assert.equal(forecast.result,actual.result);
});
