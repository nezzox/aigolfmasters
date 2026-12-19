import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourse,selectHole,surface,height} from '../course.mjs';
import {PARADE} from '../parade-profiles.mjs';
import {buildParadeArt,loadParadeAssets,PARADE_WATER,PARADE_FALL} from '../parade-venue-art.mjs';
import {weatherForVenue} from '../weather.mjs';

for(const [id,p] of Object.entries(PARADE)){
 test(p.name+' has a complete scorecard, independently authored layouts and grounded Blender assets',async()=>{
  const course=await loadCourse(id);
  const kit=await loadParadeAssets(id);
  assert.equal(course.name,p.name);
  assert.equal(course.holes.length,18);
  assert.equal(course.holes.reduce((n,h)=>n+h.par,0),72);
  assert.equal(new Set(course.holes.map(h=>h.name)).size,18);
  assert.equal(new Set(course.holes.map(h=>JSON.stringify(h.route))).size,18);
  const keys=Object.keys(kit.worldMeshes),used=new Set();
  assert(keys.length>=7);
  for(const key of keys){
   const [vertices,groups]=kit.worldMeshes[key],bounds=kit.worldBounds[key];
   assert(vertices.length%3===0&&vertices.every(Number.isFinite)&&groups.length>=2,id+' '+key);
   assert.equal(bounds.length,6);assert(Math.abs(bounds[1])<.001);
   for(const [m,ii] of groups)assert(kit.worldPalette[m]&&ii.length%3===0&&ii.every(i=>i>=0&&i<vertices.length/3));
  }
  for(const hole of course.holes){
   selectHole(hole.number,id);
   assert.equal(surface(...hole.tee),'tee');assert.equal(surface(...hole.pin),'green');
   assert(Number.isFinite(height(...hole.pin)));
   assert(hole.worldProps.length>17,hole.name);
   for(const p of hole.worldProps){
    used.add(p.kind);assert(keys.includes(p.kind),hole.name+' '+p.kind);
    const {x,z,w,d,height,y,anchor}=p;
    assert([x,z,w,d,height,y].every(Number.isFinite)&&w*d*height>0,p.kind);
    if(anchor==='fixed')continue;
    assert(Math.abs(y-hole.height(x,z))<.095,hole.name+' anchor mismatch');
    assert(!['tee','fairway','green','sand','water'].includes(hole.mappedAt(x,z)),hole.name+' obstruction on turf');
   }
   for(const p of hole.worldPools??[]){
    assert(p.outline.length>8&&p.outline.flat().every(Number.isFinite),hole.name);
    assert.equal(hole.mappedAt(p.x,p.z),'water');
    assert(hole.height(p.x,p.z)<p.level,hole.name+' submerged centre');
   }
   const tri=(dst,color,slot,...points)=>{for(const pt of points)dst.push(...pt,...color,slot);};
   const {grounded,shell,backdrop}=buildParadeArt({hole,ground:hole.height,tri},kit);
   const triangles=(grounded.length+shell.length+backdrop.length)/21;
   assert(triangles>=10000&&triangles<320000,hole.name+': '+triangles);
   for(const array of [grounded,shell,backdrop])assert(array.length%21===0&&array.every(Number.isFinite));
   const slots=new Set(shell.filter((_,i)=>i%7===6));
   assert(slots.has(PARADE_WATER)===Boolean(hole.worldPools?.length));
   assert(slots.has(PARADE_FALL)===Boolean(hole.worldFalls?.length));
   if(id==='mycelium-deep')assert.deepEqual(weatherForVenue(hole,1,1e8),{side:0,tail:0,gust:0,rain:0,wet:0});
  }
  assert(used.size>=7,id+' actual authored asset diversity');
 });
}
