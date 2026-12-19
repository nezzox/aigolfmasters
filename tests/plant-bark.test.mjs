import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeTreeMesh,bakedBarkFaces} from '../plant-bark.mjs';

test('Blender trees keep bark separate from leaves while shrubs retain their colour pass',()=>{
 const vectors=[
  [.235,.213,.144],[.208,.188,.128],[.180,.161,.109],
  [.029,.121,.079],[.367,.641,.106],[.22,.35,.08],
  [.153,.110,.062],[.175,.145,.045],[.07,.15,.06],
 ];
 const get=(i,k)=>vectors[i][k];
 const colors={getX:i=>get(i,0),getY:i=>get(i,1),getZ:i=>get(i,2)};
 assert.deepEqual([...bakedBarkFaces(colors,null,9)],[1,0,1]);
 assert.deepEqual([...bakedBarkFaces(colors,{getX:i=>[3,4,0,1,7,6][i]},6)],[0,1]);
 assert(nativeTreeMesh('Plant_Broadleaf_1_Near_shadow'));
 assert(nativeTreeMesh('Plant_Palm_0_Far_plain'));
 assert(!nativeTreeMesh('Plant_Heath_1_Near_shadow'));
});
