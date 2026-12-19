import test from 'node:test';
import assert from 'node:assert/strict';
import {desertMeshes,desertPalette} from '../desert-canyon-meshes.mjs';
import {DESERT_ART_KINDS} from '../desert-canyon-art.mjs';
import {buildCreativeArt} from '../creative-venue-art.mjs';

const triangles=mesh=>mesh[1].reduce((n,[,f])=>n+f.length/3,0);
const samples=Object.keys(DESERT_ART_KINDS).map((kind,i)=>({kind,id:570000+i,
 location:[12,10+i*20],tag:{yaw:.3+i*.14,scale:1.04,width:1}}));
function scene(points,ground=(x,z)=>3+.13*x-.06*z,route=[[12,0],[12,180]]){
 return buildCreativeArt({hole:{theme:'desert-canyon',route,sceneryPoints:()=>points},ground,
  tri:(out,c,m,...p)=>p.forEach(v=>out.push(...v,...c,m))});
}
test('Blender cactus and sedimentary landform prototypes have bounded indexed geometry and durable variants',()=>{
 assert.equal(Object.keys(desertMeshes).length,7);
 assert.deepEqual(Object.values(DESERT_ART_KINDS).sort(),Object.keys(desertMeshes).sort());
 for(const variants of Object.values(desertMeshes)){
  assert(variants.length>=2);
  assert(new Set(variants.map(v=>JSON.stringify(v[0][0]))).size===variants.length);
  for(const [detailed,far] of variants){
   assert(triangles(far)<=triangles(detailed)&&triangles(detailed)<1500);
   for(const [positions,groups] of [detailed,far]){
    assert(positions.every(Number.isFinite)&&positions.length%3===0);
    for(const [palette,t] of groups){
     assert(desertPalette[palette].length===4&&t.length%3===0);
     assert(t.every(v=>Number.isSafeInteger(v)&&v>=0&&v<positions.length/3));
    }
   }
  }
 }
});
test('desert art roots on sloping terrain without changing lies or adding collision geometry',()=>{
 const ground=(x,z)=>3+.13*x-.06*z;
 const rendered=scene(samples,ground);
 assert.deepEqual(rendered.boards,[]);assert.deepEqual(rendered.shell,[]);
 assert(rendered.grounded.length>50000&&rendered.grounded.every(Number.isFinite));
 assert.deepEqual(scene(samples,ground),rendered);
 assert(scene(samples,ground,[[220,0],[220,180]]).grounded.length<rendered.grounded.length*.74);
 const one=scene([samples[0]],ground).grounded;
 assert(one.some((y,i)=>i%7===1&&y<ground(one[i-1],one[i+1])-.15));
 assert(one.some((y,i)=>i%7===1&&y>ground(one[i-1],one[i+1])+4));
});
