import test from 'node:test';
import assert from 'node:assert/strict';
import {surface,selectHole,pin} from '../course.mjs';
import {SURFACE_ORDER} from '../courses/source-terrain.mjs';
import {markGreenCollar,sampleTurfClasses,turfAtlasLayout,turfPaintColor} from '../course-turf.mjs';

const rgba=(pixels,width,x,z)=>Array.from(pixels.slice((z*width+x)*4,(z*width+x)*4+4));

test('turf masks preserve physical classes and add a selective visual collar',()=>{
 const tile={width:31,height:23,bounds:[-3.1,-2.3,6.2,4.6]};
 const kindAt=(x,z)=>{if(x<.01)return 'green';if(z<-.31)return 'sand';if(z>.71)return 'water';return x<1.3?'fairway':'rough';};
 const pixels=sampleTurfClasses(tile,kindAt),rgb=pixels.slice();
 markGreenCollar(pixels,tile);
 const at=(x,z)=>rgba(pixels,tile.width,x,z);
 assert.deepEqual(at(12,11),[255,0,0,255]);
 assert.deepEqual(at(17,11),[0,0,255,255]); // 0.4 m out from last pure green centre
 assert.deepEqual(at(19,11),[0,0,255,0]); // 0.8 m out
 assert.deepEqual(at(22,11),[0,0,0,0]);
 assert.deepEqual(at(17,7),[0,255,0,0]); // sand stays uncollared
 assert.deepEqual(at(17,16),[255,255,255,0]); // water stays uncollared
 for(let k=0;k<pixels.length;k+=4)for(let c=0;c<3;c++)assert.equal(pixels[k+c],rgb[k+c]);
});

test('legacy turf coverage snaps to playable grass at texel centres, not the height mesh',()=>{
 selectHole(1);
 const [x,z]=pin;
 const tile={width:9,height:85,bounds:[x-.9,z-28,1.8,17]};
 const all=sampleTurfClasses(tile,surface);
 let green=0,fairway=0;
 for(let j=0;j<tile.height;j++){
  const zz=tile.bounds[1]+(j+.5)*.2;
  const col=rgba(all,9,4,j);
  if(surface(x,zz)==='green'){assert.deepEqual(col.slice(0,3),[255,0,0]);green++;}
  if(surface(x,zz)==='fairway'){assert.deepEqual(col.slice(0,3),[0,0,255]);fairway++;}
 }
 assert(green>0&&fairway>0,'probe crosses actual fairway/green contour');
});

test('course atlas remains bounded and survey overlap uses the physical priority list',()=>{
 for(const r of [[-90,110,-32,404],[-230,194,-60,660],[-240,240,-720,810]]){
  const res=turfAtlasLayout(r);
  assert(res.width<=2048&&res.height<=2048);
  assert.equal(res.width>0&&res.height>0,true);
  assert.equal(res.bounds[0],r[0]-20);
  assert.equal(res.bounds[1],r[2]-20);
 }
 assert(SURFACE_ORDER.indexOf('water')<SURFACE_ORDER.indexOf('green'));
 assert(SURFACE_ORDER.indexOf('green')<SURFACE_ORDER.indexOf('sand'));
 assert(SURFACE_ORDER.indexOf('sand')<SURFACE_ORDER.indexOf('fairway'));
 assert(SURFACE_ORDER.indexOf('rough')<SURFACE_ORDER.indexOf('short-grass'));
 assert.equal(turfPaintColor('fairway'),turfPaintColor('tee'));
 assert.notEqual(turfPaintColor('fairway'),turfPaintColor('rough'));
});

test('Heavy Rough paint maps only the existing deep lie and leaves all other texels absent',async()=>{
 const {heavyRoughPaintColor,sampleHeavyRoughMask}=await import('../course-turf.mjs');
 for(const klass of ['heavy','wetland','heath','scrub','wood'])assert.equal(heavyRoughPaintColor(klass),'#fff');
 for(const klass of ['rough','green','tee','fairway','sand','water','gravel','grassland','building'])assert.equal(heavyRoughPaintColor(klass),'#000');
 const line=['heavy','rough','green','water','sand','fairway','heavy'];
 assert.deepEqual([...sampleHeavyRoughMask({width:line.length,height:1,bounds:[0,0,line.length,1]},x=>line[Math.floor(x)])],[255,0,0,0,0,0,255]);
});
