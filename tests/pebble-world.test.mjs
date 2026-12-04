import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole,tee,pin,currentHole} from '../course.mjs';
import {buildWorld,MAT} from '../world-art.mjs';
import {pacificTerrain,roofTriangles} from '../pebble-world.mjs';

const read=file=>readFile(file,'utf8').then(JSON.parse);
const fetchFile=async url=>({ok:true,json:()=>read(url)});
const meshArt={
 tri:(out,c,m,...p)=>p.forEach(v=>out.push(...v,...c,m)),
 quad:(out,c,m,a,b,d,e)=>meshArt.tri(out,c,m,a,b,d,a,d,e),
 box:(out,x,y,z,w,h,d,c,m)=>meshArt.quad(out,c,m,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]),
};
test('mapped roof tessellation preserves concave footprint and open courtyards',async()=>{
 const geo=await read(new URL('../courses/pebble.geo.json',import.meta.url));
 const area=r=>Math.abs(r.reduce((a,[x,y],i)=>{const [q,s]=r[(i+1)%r.length];return a+x*s-y*q;},0))*.5;
 let n=0,courtyards=0;
 for(const [kind,id,outline,voids] of geo.polygons){
  if(kind!=='building')continue;
  const expected=area(outline)-voids.reduce((sum,v)=>sum+area(v),0);
  if(expected<7)continue;
  const roof=roofTriangles(outline,voids);
  const actual=roof.reduce((sum,t)=>sum+area(t),0);
  assert.ok(Math.abs(actual-expected)<.13,`footprint ${id}: ${actual} / ${expected}`);
  n++;courtyards+=Number(voids.length>0);
 }
 assert.ok(n>300&&courtyards>=5);
});
test('Pebble retains measured tee and green grade and renders only the seaward water shelf',async()=>{
 const p=await loadCourse('pebble-beach',{fetchFile});
 for(const h of p.holes){
   assert.equal(pacificTerrain(h,...h.tee),h.height(...h.tee));
   assert.equal(pacificTerrain(h,...h.pin),h.height(...h.pin));
 }
 const h=p.holes[17];
 assert.ok(h.coastDistance(-60,150)<0);
 assert.ok(pacificTerrain(h,-60,150)<h.seaLevel);
 assert.ok(h.coastDistance(60,150)>0);
 assert.equal(pacificTerrain(h,60,150),h.surveyHeight(60,150));
});
test('Pebble mesh places source architecture and cypresses without adding Scottish scenery',async()=>{
 const p=await loadCourse('pebble-beach',{fetchFile});
 for(const h of [p.holes[0],p.holes[6],p.holes[17]]){
  selectHole(h.number,p.id);
  const model=buildWorld({...meshArt,groundHeight:(x,z)=>pacificTerrain(h,x,z)});
  for(const name of ['built','foliage']){
   assert.ok(model[name].length>0&&model[name].every(Number.isFinite),`malformed ${name} data at ${h.number}`);
   assert.equal(model[name].length%21,0);
  }
  assert.equal(model.flex.length,model.foliage.length/7*4);
  const materials=(list)=>new Set(list.filter((_,i)=>i%7===6));
  if(h.number===1||h.number===18)assert.ok(materials(model.built).has(MAT.roof));
  if(h.number===18)assert.ok(materials(model.foliage).has(MAT.bark)&&materials(model.foliage).has(MAT.pine));
  assert.equal(model.water.length,0);
  assert.notDeepEqual(tee,pin);
  assert.equal(currentHole.theme,'pacific-coast');
 }
 selectHole(1);
});
