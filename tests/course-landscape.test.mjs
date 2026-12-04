import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole} from '../course.mjs';
import {buildWorld,MAT} from '../world-art.mjs';
import {landscapeProfile,makeWaterTable} from '../course-landscape.mjs';

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
const course=async id=>loadCourse(id,{allowDraft:true,fetchFile});

test('families separate arid waste, Australian heath, Florida wetlands and North American parks',()=>{
 const groups=['abu-dhabi-national','royal-melbourne-west','tpc-sawgrass-stadium','augusta-national','bethpage-black','pinehurst-no-2','royal-county-down','cape-kidnappers','valderrama'];
 const distinct=new Set(groups.map(id=>landscapeProfile(id).code));
 assert.equal(distinct.size,groups.length);
 assert.equal(landscapeProfile('emirates-majlis'),landscapeProfile('abu-dhabi-national'));
 assert.equal(landscapeProfile('emirates-majlis').wild,'palm');
 assert.equal(landscapeProfile('royal-melbourne-west').wild,'gum');
 assert.ok(landscapeProfile('augusta-national').sand[0]>landscapeProfile('pinehurst-no-2').sand[0]);
});
test('TPC Sawgrass 17 mapped lake surrounds and never covers the source island pin',async()=>{
 const p=await course('tpc-sawgrass-stadium'),h=p.holes[16],table=makeWaterTable(h,h.height);
 assert.equal(h.mappedAt(...h.pin),'green');
 assert.equal(table.lakeAt(...h.pin),null);
 assert.equal(table.lakeAt(...h.tee),null);
 const lake=table.ponds.find(v=>v.id===-17360491);
 assert.ok(lake&&lake.holes.length>=1);
 assert.ok(lake.level<h.height(...h.pin)-.37);
 let wetSamples=0;
 for(let a=0;a<Math.PI*2;a+=.1){
  const pos=[h.pin[0]+Math.cos(a)*25,h.pin[1]+Math.sin(a)*25];
  if(table.lakeAt(...pos)?.id===lake.id)wetSamples++;
 }
 // Short access corridor is dry at the same time that the hazard surrounds
 // most of the green. Keep both recognizable instead of drawing a generic pool.
 assert.ok(wetSamples>34&&wetSamples<63);
});
test('representative surveyed and modeled venues generate finite indexed painted art without changing play grade',async()=>{
 const targets=[['emirates-majlis',8],['royal-melbourne-west',6],['tpc-sawgrass-stadium',17],['augusta-national',13]];
 const tri=(a,c,m,...p)=>p.forEach(v=>a.push(...v,...c,m));
 const quad=(a,c,m,p,q,r,s)=>tri(a,c,m,p,q,r,p,r,s);
 try{
  for(const [id,n] of targets){
   const p=await course(id),h=p.holes[n-1];
   selectHole(n,id);
   const pinHeight=h.height(...h.pin);
   const built=buildWorld({tri,quad,box(){},bar(){},groundHeight:h.height});
   for(const name of ['built','water','foliage']){
     assert.equal(built[name].length%21,0,id+' '+name);
     assert.ok(built[name].every(Number.isFinite),id+' '+name+' not finite');
   }
   assert.equal(h.height(...h.pin),pinHeight);
   assert.ok(built.foliage.length>0&&built.foliage.length<2_000_000,id+' flora budget');
   assert.equal(built.flex.length,built.foliage.length/7*4);
   if(id==='tpc-sawgrass-stadium'){
    assert.ok(built.water.some((v,i)=>i%7===6&&v===MAT.pond));
    assert.ok(built.built.some((v,i)=>i%7===6&&v===MAT.bark));
   }
  }
 }finally{selectHole(1);}
});

test('pond level follows a low shoreline between mapped vertices, and an island stays dry',()=>{
 const shape={polygons:[{id:2,kind:'water',outline:[[0,0],[24,0],[24,24],[0,24]],holes:[[[9,8],[9,14],[15,14],[15,8]]]}]};
 const height=(x,z)=>Math.abs(z)<.1?3-4*Math.exp(-((x-11.2)**2)/.4):3;
 const h={scenery:()=>shape,surveyHeight:height,sceneryHeight:height,terrainMode:'modeled'};
 const lake=makeWaterTable(h,height).ponds[0];
 assert.ok(lake.level< -1.05,'spill boundary includes interior of long segments');
 assert.equal(lake.bedY(.05,.05,3),3,'the turf shoulder is not abruptly excavated');
 assert.ok(lake.bedY(20,19,3)<lake.level,'pond still has a submerged floor');
 assert.ok(lake.bedY(1.3,10,3)<lake.level,'water is visible within 1.3 metres of its mapped bank');
 assert.equal(makeWaterTable(h,height).lakeAt(11,11),null,'preserve holes and dry islands');
});

test('Abu Dhabi National 3 no longer has a surface above its lowest bank',async()=>{
 const p=await course('abu-dhabi-national'),h=p.holes[2],table=makeWaterTable(h,h.height);
 const lake=table.ponds.find(v=>v.id===91207533);
 assert.ok(lake);
 const bank=[105.2262107,276.7363701],bankY=h.sceneryHeight(...bank);
 assert.ok(lake.level<bankY-.10,`water ${lake.level} above modeled bank ${bankY}`);
 assert.equal(h.surface(...h.pin),'green');
 assert.equal(table.lakeAt(...h.pin),null);
 assert.ok(lake.level>-3.60,'keep the waterline near the actual low bank');
});
