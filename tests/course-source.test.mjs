import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {combineCourseSources,decodeElevation,loadCourseSources} from '../courses/source-terrain.mjs';

const read = async file => JSON.parse(await readFile(new URL('../courses/'+file,import.meta.url), 'utf8'));
const getPebble = async()=> {
 const [geo,dem]=await Promise.all([read('pebble.geo.json'),read('pebble.height.json')]);
 return {geo,dem,survey:combineCourseSources(geo,dem)};
};

test('Pebble uses 18 unique measured routes, each with a green and playable elevations',async()=>{
 const {geo,survey}=await getPebble();
 assert.equal(geo.license,'ODbL-1.0');
 assert.equal(geo.missingGreens.length,0);
 assert.equal(new Set(geo.holeRoutes.map(h=>h.osmWay)).size,18);
 assert.equal(geo.holeRoutes.reduce((sum,h)=>sum+h.par,0),72);
 assert.equal(survey.count,18);
 for(let i=1;i<=18;i++){
  const h=survey.toHole(i);
  assert.equal(h.number,i);
  assert.equal(h.mappedSurface(...h.pin),'green');
  for(const p of [h.tee,h.pin]){
   assert.ok(Number.isFinite(h.height(...p)),`missing height at hole ${i} /${p}`);
   const roundtrip=h.fromWorld(...h.toWorld(...p));
   assert.ok(Math.hypot(roundtrip[0]-p[0],roundtrip[1]-p[1])<1e-8);
  }
  assert.ok(h.distance+.2>=h.span && h.distance>75 && h.distance<625);
 }
 const seventh=survey.toHole(7);
 assert.equal(seventh.par,3);
 assert.ok(seventh.span>92 && seventh.span<104);
 assert.ok(seventh.height(...seventh.tee)>seventh.height(...seventh.pin)+1);
 assert.ok(geo.lines.some(([name])=>name==='coastline'));
 assert.ok(geo.polygons.some(([name])=>name==='sand'));
});

test('projected surface checks keep mapped land on the positive side of a coastline', () => {
 const shape=(num)=>({number:num, line:[[3,3],[3,12]],greenId:1});
 const data={id:'fixture',format:1,license:'ODbL-1.0',origin:[0,0],bounds:[-20,-20,20,20],
  polygons:[['green',1,[[2,11],[4,11],[4,13],[2,13]],[]]],
  lines:[['coastline',2,[[0,0],[0,-20]]]],holeRoutes:Array.from({length:18},(_,i)=>shape(i+1))};
 const world=combineCourseSources(data);
 assert.ok(world.coastDistance(2,-8)>0);
 assert.ok(world.coastDistance(-2,-8)<0);
 assert.equal(world.mappedSurface(3,12),'green');
 assert.equal(world.mappedSurface(-2,2),null);
 assert.equal(world.toHole(1).height(0,10),null);
});

test('source loader fetches only requested packaged course assets', async()=>{
 const requested=[];
 const fetchFile=async url=>{
  requested.push(url.pathname.slice(url.pathname.lastIndexOf('/')+1));
  return {ok:true,json:()=>read(requested.at(-1))};
 };
 const geoOnly=await loadCourseSources('pebble',{terrain:false,fetchFile});
 assert.deepEqual(requested,['pebble.geo.json']);
 assert.equal(geoOnly.dem,null);
 await assert.rejects(loadCourseSources('../unsafe',{fetchFile}),TypeError);
});

test('terrain decoder is strict about truncation, projection mismatch and no-data bounds',async()=>{
 const {geo,dem,survey}=await getPebble();
 const [x,y]=survey.dem.start;
 assert.equal(survey.dem.sample(x-.01,y),null);
 assert.equal(survey.dem.sample(NaN,y),null);
 const truncated={...dem,grid:{...dem.grid,data:dem.grid.data.slice(0,-12)}};
 assert.throws(()=>decodeElevation(truncated),TypeError);
 assert.throws(()=>combineCourseSources(geo,{...dem,crs:'EPSG:4326'}),TypeError);
});
