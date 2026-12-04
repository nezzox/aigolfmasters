import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole} from '../course.mjs';
import {makeReferenceHeight,makeModeledBunkerRelief} from '../course-relief.mjs';
import {greenElevationRange,greenShade} from '../green-relief.mjs';
import {clubs,simulate} from '../golf.mjs';

const read=async pathname=>JSON.parse(await readFile(pathname,'utf8'));
const get=()=>loadCourse('abu-dhabi-national',{fetchFile:async url=>({ok:true,json:()=>read(url)})});
const grade=(h,x,z,d=.45)=>Math.hypot(h.height(x+d,z)-h.height(x-d,z),h.height(x,z+d)-h.height(x,z-d))/(d*2);
const profile=await read(new URL('../courses/abu-dhabi-national.relief.json',import.meta.url));
const geometry=await read(new URL('../courses/abu-dhabi.geo.json',import.meta.url));
const base=h=>makeReferenceHeight(h.route,profile.holes[h.number-1].grade);

test('all 18 Abu Dhabi greens have readable distinct relief without moving the cup or changing hazards',async()=>{
 const course=await get();
 assert.match(course.credits[0],/estimated green contours and bunker depths/);
 const signs=new Set();
 for(const h of course.holes){
  const [x,z]=h.pin,old=base(h);
  assert.equal(h.surface(x,z),'green');
  assert.equal(h.height(...h.pin),old(...h.pin));
  assert.equal(h.height(...h.tee),old(...h.tee));
  const pinSlope=grade(h,x,z);
  assert.ok(pinSlope>.008&&pinSlope<.046,`Hole ${h.number}: ${pinSlope}`);
  const green=(a,b)=>h.surface(a,b)==='green';
  const levels=greenElevationRange(h.pin,h.height,green,{radius:5});
  const oldLevels=greenElevationRange(h.pin,old,green,{radius:5});
  assert.ok(levels.hi-levels.lo>.10);
  assert.ok(levels.hi-levels.lo>1.10*(oldLevels.hi-oldLevels.lo));
  assert.ok(greenShade(levels.hi,levels)-greenShade(levels.lo,levels)>=22);
  signs.add([h.height(x+4,z),h.height(x,z+4),h.height(x-4,z),h.height(x,z-4)].map(v=>Math.round((v-old(x,z))*1000)).join(','));
  for(let dx=-25;dx<=25;dx+=1.2)for(let dz=-25;dz<=25;dz+=1.2){
   const a=x+dx,b=z+dz,s=h.surface(a,b);
   if(s==='green'&&Math.hypot(dx,dz)<=10)assert.ok(grade(h,a,b)<.109,`Hole ${h.number} green too steep to putt`);
   if(!['green','sand'].includes(s))assert.equal(h.height(a,b),old(a,b));
  }
 }
 assert.equal(signs.size,18);
});

test('hole 3 putts break downhill to the right, and a short tap still goes in on all 18 holes',async()=>{
 const c=await get(),club=clubs.at(-1),skills={power:10,control:15,curve:15,spin:10};
 try{
  for(const h of c.holes){
   selectHole(h.number,c.id);
   const from=[h.pin[0],h.pin[1]-.24];
   assert.equal(h.surface(...from),'green');
   const options={from,target:h.pin,club,spin:0,curve:0,skills,weather:{wet:0}};
   const shot=simulate(options);
   assert.equal(shot.result,'holed',`tap-in on ${h.number}`);
   assert.deepEqual(simulate(options),shot);
   if(h.number===3){
    const toward=[h.pin[0],h.pin[1]-7];
    const shot=simulate({...options,from:toward});
    const right=shot.frames.at(-1).x-toward[0];
    assert.ok(right>.20,`putt should break towards the low side, delta ${right}`);
   }
  }
 }finally{selectHole(1);}
});

test('all Abu Dhabi mapped bunkers are recessed with a finite sand bowl and a continuous rim',async()=>{
 const relief=makeModeledBunkerRelief(geometry.polygons),course=await get();
 let min=Infinity,max=0;
 const sand=geometry.polygons.filter(([kind])=>kind==='sand');
 assert.equal(sand.length,105);
 for(const [,,ring] of sand){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
  let de=0;
  for(let i=0;i<32;i++)for(let j=0;j<32;j++)de=Math.max(de,-relief(a+(i+.5)*(b-a)/32,c+(j+.50)*(d-c)/32));
  min=Math.min(min,de);max=Math.max(max,de);
  assert.ok(de>=.18&&de<=1.30,`bunker depth ${de}`);
  assert.ok(Math.abs(relief(...ring[0]))<.001,'no curb at the edge');
 }
 assert.ok(max-min>.42,'vary depth with bunker size');
 // Recesses must reach the authoritative calculation and the render's
 // ground delegate, not just the material color on the sand mask.
 let integrated=0;
 for(const h of course.holes){
  const old=base(h),[x,z]=h.pin;
  for(let dx=-31;dx<=31;dx+=1.15)for(let dz=-34;dz<=34;dz+=1.15){
   const a=x+dx,b=z+dz;
   if(h.surface(a,b)!=='sand')continue;
   const de=relief(...h.worldAt(a,b));
   assert.ok(Math.abs(h.height(a,b)-old(a,b)-de)<1e-10);
   assert.equal(h.sceneryHeight(a,b),h.height(a,b));
   if(de<-.24)integrated++;
  }
 }
 assert.ok(integrated>180);
});
