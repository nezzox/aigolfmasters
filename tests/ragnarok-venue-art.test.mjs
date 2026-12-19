import test from 'node:test';
import assert from 'node:assert/strict';
import {createRagnarok} from '../courses/ragnarok.mjs';
import {ragnarokMeshes,ragnarokBounds,ragnarokPalette} from '../ragnarok-meshes.mjs';
import {buildRagnarokArt,LAVA,FLAME,VENT_ASH,BUBBLE} from '../ragnarok-venue-art.mjs';
import {weatherForVenue} from '../weather.mjs';

const assets={ragnarokMeshes,ragnarokBounds,ragnarokPalette};
test('Ragnarök renders molten terrain, embers and seated Blender props on every hole',()=>{
 for(const h of createRagnarok().holes){
  const tri=(dst,c,mat,...points)=>{for(const pt of points)dst.push(...pt,...c,mat);};
  const {grounded,shell,lights}=buildRagnarokArt({hole:h,ground:h.height,tri},assets);
  assert(grounded.length/21>10000&&grounded.length/21<220000,h.name+' triangle budget');
  assert(lights.length>=h.lavaPools.length,h.name);
  const materials=new Set();
  for(let i=0;i<shell.length;i+=7){
   assert(shell.slice(i,i+7).every(Number.isFinite),h.name);
   materials.add(shell[i+6]);
  }
  assert(materials.has(LAVA)&&materials.has(FLAME)&&materials.has(VENT_ASH)&&materials.has(BUBBLE),h.name);
  for(let i=0;i<grounded.length;i+=7){
   const [x,y,z]=grounded.slice(i,i+3);
   assert(Number.isFinite(x+y+z),h.name);
   assert.equal(h.mappedAt(x,z),'out',h.name+' scenery on turf or lava');
   assert(y>=h.height(x,z)-.024,h.name+' model clipped below its pad');
  }
  const w=weatherForVenue(h,527,400000,{side:4,tail:-3,gust:2,wet:1,rain:1});
  assert.equal(w.wet,0);assert.equal(w.rain,0);
 }
});
