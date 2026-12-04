import test from 'node:test';
import assert from 'node:assert/strict';
import {pathSections,terrainPath,teeMarker,localCourseProps,footprintRoof} from '../course-scenics.mjs';
import {roofTriangles} from '../pebble-world.mjs';
import {MAT} from '../world-art.mjs';

const tri=(out,c,m,...p)=>p.forEach(v=>out.push(...v,...c,m));
const quad=(out,c,m,a,b,d,e)=>{tri(out,c,m,a,b,d);tri(out,c,m,a,d,e);};

test('cart trail eases tight corners and keeps original disconnected gaps',()=>{
 const curve=pathSections([[0,0],[0,9],[7,9],[157,159],[168,159]],{width:.81});
 assert.equal(curve.length,2);
 assert.deepEqual(curve[0][0].p,[0,0]);
 assert.deepEqual(curve[0].at(-1).p,[7,9]);
 assert(curve[0].some(({p})=>p[0]>.03&&p[0]<.70&&p[1]>8.33&&p[1]<8.99));
 for(const stations of curve)for(let i=1;i<stations.length;i++){
  const a=stations[i-1].p,b=stations[i].p,r=stations[i].right;
  assert(Math.hypot(b[0]-a[0],b[1]-a[1])<=1.80000001);
  assert(Math.hypot(...r)<.95);
 }
});
test('cart path humps and shoulders share vertices across bends and avoid blocked areas',()=>{
 const chain=[[0,0],[0,9],[8,9],[8,20]],built=[],ground=(x,z)=>3+.04*x-.02*z;
 let calls=0;
 const coloredQuads=[];
 const count=terrainPath({chain,code:5,ground,allowed:(x,z)=>x<6&&z<13,built,MAT,seed:18,
  quad:(mesh,c,m,...p)=>{calls++;coloredQuads.push(p);quad(mesh,c,m,...p);}});
 assert(count>8&&calls===count*5);
 assert(built.every(Number.isFinite));
 for(const points of coloredQuads)for(const [x,y,z] of points){
  assert(x<6&&z<13);
  assert(y-ground(x,z)>.034&&y-ground(x,z)<.06);
 }
 assert.deepEqual(coloredQuads[0][1],coloredQuads[5][0]);
 assert.deepEqual(coloredQuads[0][2],coloredQuads[5][3]);
});
test('regional tee markers stay on the ground within a small shape/shadow budget',()=>{
 const arr=[],ground=(x,z)=>1.15+.01*x-.01*z,x=-1.7,z=2.2;
 teeMarker({arr,x,z,ground,tri,quad,MAT,code:11});
 assert(arr.length/21<170&&arr.length/21>90);
 for(let i=0;i<arr.length;i+=7){
  assert(Math.hypot(arr[i]-x,arr[i+2]-z)<.10);
  assert(arr[i+1]-ground(x,z)>-.027&&arr[i+1]-ground(x,z)<.097);
  assert.equal(arr[i+6],MAT.paint);
 }
});
test('wet reeds, Sandbelt heath and desert bunchgrass share bounded but distinct geometry',()=>{
 const route=[[0,0],[1,122],[9,242],[0,393]],ground=(x,z)=>.025*x-.02*z;
 const pass=code=>{
  const out=[],c=localCourseProps({out,tri,quad,MAT,code,number:8,route,ground,allowed:(x,z,p)=>Math.abs(x)>14+p});
  assert(c>8&&c<=38);
  assert(out.length/21<3000);
  for(let i=0;i<out.length;i+=7){
   assert(Math.abs(out[i])>14&&out[i+1]-ground(out[i],out[i+2])<.63);
   assert.equal(out[i+6],MAT.foliage);
  }
  return out;
 };
 const wet=pass(3),heath=pass(2),desert=pass(1);
 assert.deepEqual(wet,pass(3));
 assert.notDeepEqual(wet,desert);
 assert.notDeepEqual(wet,heath);
});
test('small buildings receive one pitched ridge; desert club annexes stay low and flat',()=>{
 const footprint=[[0,0],[14,0],[14,5],[0,5]],out=[],d=[];
 const emit=(target,code)=>footprintRoof({out:target,outline:footprint,tri,quad,triangulate:roofTriangles,MAT,y:5,code,color:[.35,.31,.26]});
 emit(out,5);emit(d,1);
 assert.equal(out.length/21,6);
 const peaks=new Set();
 for(let i=0;i<out.length;i+=7)if(out[i+1]>5.1)peaks.add(out.slice(i,i+3).join(','));
 assert.equal(peaks.size,2);
 for(let i=0;i<d.length;i+=7)assert.equal(d[i+1],5.061);
});
