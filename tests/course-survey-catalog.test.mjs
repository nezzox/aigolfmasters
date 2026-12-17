import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {combineCourseSources} from '../courses/source-terrain.mjs';

const root=new URL('../courses/',import.meta.url);
const expected=['abu-dhabi','augusta','bethpage','cape-kidnappers','carnoustie','emirates','oakmont','pebble','pine-valley','pinehurst','prestwick','royal-county-down','royal-melbourne','sawgrass','shinnecock','torrey-pines','turnberry','ullna','valderrama','wentworth'];
const parse=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));

test('the 20 expansion sources each contain the intended 18 unique routing features',async()=>{
 const entries=await readdir(root);
 const geo=entries.filter(name=>name.endsWith('.geo.json')).map(n=>n.slice(0,-9)).sort();
 assert.deepEqual(geo,[...expected,'ulriksdal'].sort());
 const globalRoutes=new Set();
 for(const id of expected){
  const g=await parse(id+'.geo.json');
  assert.equal(g.id,id);
  assert.equal(g.license,'ODbL-1.0');
  assert.deepEqual(g.holeRoutes.map(h=>h.number),Array.from({length:18},(_,i)=>i+1));
  assert.deepEqual(g.missingGreens,[],`${id} must have 18 mapped greens`);
  const d=entries.includes(id+'.height.json')?await parse(id+'.height.json'):null;
  const survey=combineCourseSources(g,d);
  const endpointHeights=[];
  for(const src of g.holeRoutes){
   assert.ok(!globalRoutes.has(src.osmWay),`layout reused OSM route ${src.osmWay}`);
   globalRoutes.add(src.osmWay);
   assert.ok(src.par>=3 && src.par<=5,`${id} ${src.number} invalid par`);
   assert.ok(src.distance>65 && src.distance<640,`${id} ${src.number} implausible route length`);
   const h=survey.toHole(src.number);
   assert.ok(h.span>60 && h.bearing>=0 && h.bearing<360,`${id} ${src.number} orientation`);
   assert.equal(h.mappedSurface(...h.pin),'green',`${id} ${src.number} mapped pin`);
   assert.ok(h.greenPolygon?.length>=3,`${id} ${src.number} green geometry`);
   if(d){
    assert.ok(Number.isFinite(h.height(...h.tee)),`${id} ${src.number} mapped tee height`);
    assert.ok(Number.isFinite(h.height(...h.pin)),`${id} ${src.number} mapped pin height`);
    endpointHeights.push(h.height(...h.tee),h.height(...h.pin));
   }
  }
  if(d)assert.ok(Math.max(...endpointHeights)-Math.min(...endpointHeights)>1,`${id} must not silently use a constant raster`);
 }
 assert.equal(globalRoutes.size,expected.length*18);
});

test('Bethpage Black 16 retains the surveyed route and a distinct, documented game pin',async()=>{
 const data=await parse('bethpage.geo.json');
 const dem=await parse('bethpage.height.json');
 const reference=data.holeRoutes[15];
 assert.equal(reference.greenId,1108780649);
 assert.equal(reference.pinSource,'center-of-mapped-green');
 assert.notDeepEqual(reference.pin,reference.line.at(-1));
 const address=combineCourseSources(data,dem).toHole(16);
 assert.equal(address.mappedSurface(...address.pin),'green');
});

test('Sawgrass Stadium hole 17 keeps the mapped water gap in front of the island green',async()=>{
 const data=await parse('sawgrass.geo.json');
 const dem=await parse('sawgrass.height.json');
 const h=combineCourseSources(data,dem).toHole(17);
 assert.equal(h.par,3);
 assert.equal(h.mappedSurface(...h.tee),'tee');
 assert.equal(h.mappedSurface(0,h.pin[1]-45),'water');
 assert.equal(h.mappedSurface(...h.pin),'green');
});

test('Wentworth West 12 retains its documented route and mapped pin inside the recovered green',async()=>{
 const geometry=await parse('wentworth.geo.json');
 const dem=await parse('wentworth.height.json');
 const src=geometry.holeRoutes[11];
 assert.equal(src.osmWay,1020404451);
 assert.equal(src.greenId,914755700);
 assert.deepEqual(src.line.at(-1),[48.4,552.4]);
 assert.equal(src.pin,undefined,'must not replace the mapped pin with a synthetic pin');
 const hole=combineCourseSources(geometry,dem).toHole(12);
 assert.equal(hole.mappedSurface(...hole.pin),'green');
 assert.ok(Number.isFinite(hole.height(...hole.pin)), 'green needs measured terrain beneath it');
 const bunkers=geometry.polygons.filter(([kind,id])=>kind==='sand'&&[914755697,914755698,914755699].includes(id));
 assert.equal(bunkers.length,3,'recover mapped adjacent sand, not just the putting surface');
});

test('official scorecard facts correct game pars without modifying source route pars or distances',async()=>{
 for(const [id,number,mapped,expected] of [
  ['shinnecock',12,5,4],['royal-melbourne',4,4,5],['royal-melbourne',12,4,5],['turnberry',5,4,5]
 ]){
  const g=await parse(id+'.geo.json'),route=g.holeRoutes[number-1],loaded=combineCourseSources(g).toHole(number);
  assert.equal(route.par,mapped,`${id} ${number}: keep the original OSM field unchanged`);
  assert.equal(loaded.par,expected);
  assert.match(loaded.parSource,/^https:\/\//);
  assert.deepEqual(loaded.line,route.line);
  assert.equal(loaded.distance,route.distance);
 }
 const raw=await parse('turnberry.geo.json'),survey=combineCourseSources(raw);
 for(let n=1;n<=18;n++){
  assert.equal(raw.holeRoutes[n-1].name,`Alisa ${n}`);
  const hole=survey.toHole(n);
  assert.equal(hole.name,`Ailsa ${n}`);
  assert.match(hole.nameSource,/^https:\/\//);
 }
});
