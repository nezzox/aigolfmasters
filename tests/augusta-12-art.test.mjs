import {test} from 'node:test';
import assert from 'node:assert/strict';
import {augustaCreekLevel,subdivideWater} from '../augusta-12-art.mjs';

test('the rendered creek meets its local bank without raising distant lakes',()=>{
 const old=-7.425;
 assert.equal(augustaCreekLevel(old,2,135),-4.98);
 assert.ok(augustaCreekLevel(old,62,162)>old);
 assert.equal(augustaCreekLevel(old,114,135),old);
 assert.equal(augustaCreekLevel(-3.98,2,135),-3.98);
});

test('neighboring water triangles subdivide to identical boundary vertices',()=>{
 const sample=(a,b,c)=>{
  const common=[];
  subdivideWater(a,b,c,4,(...triangle)=>common.push(...triangle.filter(p=>p[1]===0).map(p=>p[0])));
  return [...new Set(common)].sort((a,b)=>a-b);
 };
 const a=[0,0],b=[16,0];
 assert.deepEqual(sample(a,b,[0,8]),sample(b,a,[0,-9]));
 assert.equal(sample(a,b,[0,8]).length,17);
});
