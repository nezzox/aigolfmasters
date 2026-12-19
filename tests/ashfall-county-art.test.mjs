import assert from 'node:assert/strict';
import test from 'node:test';
import {loadCourse,selectHole,surface,height} from '../course.mjs';
import {ashfallMeshes,ashfallPalette,ashfallBounds} from '../ashfall-meshes.mjs';
import {buildAshfallArt,loadAshfallAssets} from '../ashfall-venue-art.mjs';
import {cityBlockSweep} from '../city-collision.mjs';

const id='ashfall-county';
const course=await loadCourse(id);
const keys=['diner','service','silo','overpass','shelter','shack','wreck','bus','pylon','deadTree','debris','road'];

test('Ashfall uses Blender meshes with bounded material indices, feet at grade, and real detail',()=>{
 assert(keys.every(k=>ashfallMeshes[k]&&ashfallBounds[k]));
 for(const [name,[vertices,groups]] of Object.entries(ashfallMeshes)){
  assert(vertices.length%3===0&&vertices.length>=12&&vertices.every(Number.isFinite),name);
  const coords=[0,1,2].map(axis=>vertices.filter((_,i)=>i%3===axis));
  const measured=[...coords.map(a=>Math.min(...a)*.001),...coords.map(a=>Math.max(...a)*.001)];
  for(let i=0;i<6;i++)assert(Math.abs(ashfallBounds[name][i]-measured[i])<.0011,name);
  assert(Math.abs(measured[1])<.0011,name+' must have a seated base');
  assert(measured[3]>measured[0]&&measured[5]>measured[2],name);
  for(const [m,indices] of groups){
   assert(ashfallPalette[m]?.length===4&&indices.length%3===0,name);
   assert(indices.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length/3),name);
  }
  assert(groups.reduce((sum,[,p])=>sum+p.length/3,0)>10,name);
 }
});

test('Ashfall emits playable-size scenery on all 18 holes without floating bases or crossing turf',async()=>{
 await loadAshfallAssets();
 for(const h of course.holes){
  const tri=(dst,c,mat,...points)=>{
   for(const [x,y,z] of points){
    assert(Number.isFinite(x+y+z),h.name);
    assert.equal(h.mappedAt(x,z),'out',h.name+' scenery crosses playing turf');
    assert(y>=h.height(x,z)-.13,h.name+' has buried scenery');
   }
   dst.push(1);
  };
  const rendered=buildAshfallArt({hole:h,ground:h.height,tri});
  assert(rendered.shell.length>400&&rendered.grounded.length>400,h.name);
  assert(rendered.shell.length+rendered.grounded.length<240000,h.name+' scenery triangle budget');
 }
});

test('Ashfall observes solid terrain obstacles using the existing collision model',()=>{
 for(const h of course.holes){
  selectHole(h.number,id);
  assert.equal(surface(...h.tee),'tee');
  assert.equal(surface(...h.pin),'green');
  assert(Number.isFinite(height(...h.tee)+height(...h.pin)));
  const hit=cityBlockSweep(h.cityBlocks,.02135);
  for(const block of h.cityBlocks){
   const {x,z,w,y,height:top}=block;
   const low=y+top*.5;
   assert(hit([x-w*.5-.25,low,z],[x,low,z],1),h.name);
   assert(!hit([x-w*.5-.25,y+top+.10,z],[x,y+top+.10,z],1),h.name);
  }
 }
});
