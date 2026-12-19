import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {planner,panMapCentre,zoomMapCentre} from '../planner.mjs';
import {plannerTreePlacements,treeInk,greenSheet} from '../planner-art.mjs';
import {tee,pin,bounds,currentHole,loadCourse,selectHole} from '../course.mjs';
import {oldCourseTrees} from '../old-course-trees.mjs';
import {surveyTrees} from '../course-landscape.mjs';
import {pacificTrees} from '../pebble-world.mjs';

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
function harness(run){
 const previous=globalThis.document,stats={canvases:0,rasters:0,blits:[]};
 const noop=()=>{};
 const canvas=()=>{
  const ctx=new Proxy({
   measureText:()=>({width:17}),
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData:()=>{stats.rasters++;},
   drawImage:(...args)=>{stats.blits.push(args);},
  },{get:(t,k)=>t[k]??noop});
  return {width:330,height:297,getContext:()=>ctx};
 };
 globalThis.document={createElement:()=>{stats.canvases++;return canvas();}};
 try{run({canvas,stats});}
 finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
}

test('map markers keep exact IDs and trunk coordinates from all three 3D tree families',async()=>{
 for(const [course,no,trees] of [
  ['st-andrews-old',2,oldCourseTrees],['pebble-beach',18,pacificTrees],['pine-valley',7,surveyTrees],
  ['augusta-national',13,surveyTrees],['abu-dhabi-national',3,surveyTrees],
 ]){
  await loadCourse(course,{fetchFile,allowDraft:true});selectHole(no,course);
  const layout={...currentHole,tee,pin,bounds},marks=plannerTreePlacements(layout),reference=trees(layout);
  assert(marks.length,course);
  const anchors=a=>a.map(({id,x,z})=>[id,x,z]);
  assert.deepEqual(anchors(marks),anchors(reference),course);
  assert(marks.every(x=>['leaf','palm','pine'].includes(x.symbol)));
  if(course==='abu-dhabi-national')assert(marks.some(x=>x.symbol==='palm'));
 }
 selectHole(1);
});

test('visible tree centroids follow the projection without invented or shifted markers',()=>{
 harness(({canvas,stats})=>{
  const ctx=canvas().getContext('2d'),sprites=Object.create(null),markers=[
   {x:4,z:12,H:12,symbol:'pine'},{x:8,z:22,H:3,symbol:'leaf'},{x:400,z:900,H:12,symbol:'palm'},
  ];
  const tx=([x,z])=>[x*3+80,300-z];
  assert.equal(treeInk(ctx,markers,tx,300,330,3,sprites),2);
  assert.deepEqual(Object.keys(sprites).sort(),['leaf','pine']);
  for(let i=0;i<2;i++){
   const [,left,top,w,h]=stats.blits[i];
   assert.deepEqual([left+w*.5,top+h*.5],tx([markers[i].x,markers[i].z]));
  }
 });
});

test('dragging, zooming and changing aim do not regenerate terrain or local green rasters',()=>{
 selectHole(2);
 harness(({canvas,stats})=>{
  const map=planner(canvas()),from=[pin[0]+2,pin[1]-3],
   frame={from,target:pin,max:18,enabled:true,curve:0,green:true,putting:true};
  map.draw({...frame,moving:true});
  const generated=stats.rasters;
  assert.equal(generated,2,'course and green are each rasterized once');
  const centre=map.inverse([165,148.5]);
  for(let i=0;i<28;i++){
   const scale=map.scale;
   const pan=panMapCentre(centre,i*.85,-i*.71,scale,[-220,220,360,540]);
   const zoom=1+(i%6)*.25;
   const anchor=zoomMapCentre(pan,pin,1,zoom);
   map.draw({...frame,moving:true,zoomLevel:zoom,centre:anchor,target:[pin[0]+i*.008,pin[1]]});
   const roundTrip=map.inverse(map.tx(pin));
   assert(roundTrip.every((v,k)=>Math.abs(v-pin[k])<1e-10));
  }
  assert.equal(stats.rasters,generated,'terrain/elevation pixels are reused');
  map.draw({...frame,moving:true,green:false,greenProjection:true,putting:false,centre});
  map.draw({...frame,moving:true,centre});
  assert.equal(stats.rasters,generated,'club switches keep the cached elevation for the same ball');
  map.draw({...frame,moving:true,centre,from:[from[0]-4,from[1]]});
  assert.equal(stats.rasters,generated+1,'new ball position changes only the local green sheet');
 });
 selectHole(1);
});

test('the green contour cache contains real axis-aligned isolines and skips the bunker',()=>{
 harness(()=>{
  const g=greenSheet([0,2],[0,0],(x,z)=>z*.07,(x,z)=>Math.abs(x)<4&&z>-.5&&z<3.6);
  assert.equal(g.native,false,'headless tests inspect the exact path endpoints');
  const lines=g.paths.flat();
  assert(lines.length>10);
  assert(lines.every(([a,b])=>Math.abs(a[1]-b[1])<1e-8));
  assert(lines.every(([a,b])=>Math.abs((a[0]+b[0])/2)<4&&a[1]>-.5&&a[1]<3.6));
 });
});

test('settled close zoom repaints a bounded viewport once and keeps aim coordinates',()=>{
 selectHole(2);
 harness(({canvas,stats})=>{
  const map=planner(canvas()),frame={from:tee,target:pin,max:18,enabled:true,curve:0,zoomLevel:12,centre:tee};
  map.draw({...frame,moving:true});
  const generated=stats.rasters;
  assert.equal(generated,1,'no new raster while scrolling');
  map.draw(frame);
  assert.equal(stats.rasters,generated+1);
  const detail=stats.blits.at(-2);
  assert(detail[0].width<=768&&detail[0].height<=768);
  assert(detail[0].width>=330&&detail[0].height>=297);
  map.draw({...frame,target:[tee[0]+1,tee[1]+2]});
  assert.equal(stats.rasters,generated+1);
  assert.deepEqual(map.inverse(map.tx(tee)),tee);
 });
 selectHole(1);
});
