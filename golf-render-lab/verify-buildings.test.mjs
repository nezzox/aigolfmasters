import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from './vendor/three/build/three.module.js';
import {loadCourse, getCourse, selectHole, height} from '../course.mjs';
import {planBuildings,installBuildings} from './buildings.mjs';

const fetchFile=async u=>new Response(await readFile(u));
const area=r=>Math.abs(r.reduce((a,[x,z],i)=>{
 const [u,v]=r[(i+1)%r.length];return a+x*v-z*u;
},0))*.5;
function inside(r,[x,z]){
 let hit=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[j],[c,d]=r[i];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}

function checkRoof(b){
 const covered=b.roof.reduce((n,r)=>n+area(r),0);
 assert.ok(Math.abs(covered-b.areaWithHoles)<Math.max(.00005,b.areaWithHoles*1.e-6),
   `projected area for ${b.id}: exact mapped ${b.areaWithHoles}, roof ${covered}`);
 for(const tri of b.roof){
  if(area(tri)<.00001)continue;
  const c=[0,1].map(i=>tri.reduce((a,q)=>a+q[i],0)/3);
  assert.ok(inside(b.outer,c)&&!b.holes.some(q=>inside(q,c)),`roof left source polygon ${b.id}`);
 }
}
test('Pinned Blender kit exports small Draco/WebP artwork and all role variants', async()=>{
 const bytes=await readFile(new URL('./assets/course-buildings.glb',import.meta.url));
 assert.ok(bytes.length<400_000);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 for(const node of ['Sash_Stone','Sash_Coastal','Sash_Mediterranean','Sash_Clubhouse','Sash_Desert','Entry_Club','Entry_Shed','Chimney_Stack','Club_Pediment']){
  assert.ok(json.nodes.some(n=>n.name===node),node);
 }
 assert.ok(json.materials.some(m=>m.normalTexture&&m.name==='Wall_Ashlar'));
 assert.ok(json.extensionsRequired.includes('KHR_draco_mesh_compression'));
});
test('Concave footprint and courtyard are never filled or moved',()=>{
 const small={kind:'building',id:7,outline:[[0,0],[11,0],[11,5],[6,5],[6,13],[0,13]],holes:[[[1,2],[4,2],[4,6],[1,6]]]};
 const work={courseId:'shinnecock-hills',number:1,scenery:()=>({polygons:[small]})};
 const [b]=planBuildings(work,(x,z)=>x*.04-z*.07,{anchor:[0,0]});
 assert.deepEqual(b.outer,small.outline);assert.deepEqual(b.holes,small.holes);
 checkRoof(b);
 const scene=new T.Scene(),stone=new T.MeshStandardMaterial();
 const materials=new Map([b.flags.wall,b.flags.roof,'Wall_Ashlar'].map(n=>[n,stone]));
 const layout=installBuildings(scene,{materials,templates:new Map()},work,(x,z)=>x*.04-z*.07,{anchor:[0,0]});
 assert.equal(layout.count,1);
 assert.ok(layout.sites[0].camera.every(Number.isFinite));
 assert.ok(layout.group.children.some(m=>m.geometry.attributes.position.count>0));
 layout.dispose();assert.equal(scene.children.length,0);
});
test('Seven actual sourced holes preserve geometry and region, no fake Pebble hole 7 scenery',async()=>{
 const checks=[['pebble-beach',7,0],['pebble-beach',18,12],['royal-county-down',18,12],
   ['abu-dhabi-national',18,9],['emirates-majlis',18,5],['torrey-pines-south',18,5],['wentworth-west',18,2]];
 for(const [id,n,lower] of checks){
  const c=await loadCourse(id,{fetchFile}),h=c.holes[n-1];
  const p=planBuildings(h,h.height,{anchor:h.pin,radius:180,courseId:id});
  if(lower===0){assert.equal(p.length,0);continue;}
  assert.ok(p.length>=lower,`${id} ${n} ${p.length}`);
  const raw=h.scenery().polygons;
  for(const b of p){
   const src=raw.find(p=>p.id===b.id&&p.kind==='building');
   assert.equal(b.source,'mapped');
   assert.ok(b.outer.every(pt=>src.outline.includes(pt)));
   checkRoof(b);
  }
  if(id.includes('emirates')||id.includes('abu-dhabi'))assert.ok(p.every(b=>b.flat&&b.flags.roof==='Roof_FlatMasonry'));
  if(id.includes('torrey'))assert.ok(p.every(b=>b.flags.roof==='Roof_Terracotta'));
 }
});
test('Old Course #1 and #18 omit inventions and retain existing town centres; #2 truly empty',()=>{
 const id='st-andrews-old',c=getCourse(id);
 for(const n of [1,2,18]){
  selectHole(n,id);const h={...c.holes[n-1],courseId:id};
  const list=planBuildings(h,height,{anchor:n===1?h.tee:h.pin,radius:190});
  if(n===2){assert.equal(list.length,0);continue;}
  const clubhouse=list.find(p=>p.id===(n===1?-1000:-1800));
  assert.ok(clubhouse);assert.equal(clubhouse.level,3);
  assert.deepEqual(clubhouse.center,n===1?[-24,-24]:[h.pin[0]-18,h.pin[1]+36]);
  assert.ok(list.every(b=>b.source==='authored-town'));
  for(const b of list)checkRoof(b);
 }
});
