import test from 'node:test';
import assert from 'node:assert/strict';
import {shorelineSegments,localShorePatches,interpolatedGround,joinedStreamQuads} from '../shore-detail.mjs';

test('shore detail stays local, samples the curved bank and stitches exactly to coarse terrain',()=>{
 const axis=Array.from({length:34},(_,i)=>i*1.5);
 const terrain=(x,z)=>Math.sin(x*.31)*Math.sin(z*.7);
 const points=axis.map(z=>axis.map(x=>({x,z,geo:terrain(x,z),clr:[.3,.4,.5],normal:[0,1,0],irregular:.7})));
 const ponds=[{outline:[[7.67,8],[13,13],[15,11]],holes:[[[10,11],[11,11],[11,11.4]]]}];
 const patches=localShorePatches(axis,axis,points,shorelineSegments(ponds),terrain);
 assert(patches.size>10&&patches.size<100,patches.size);
 assert.equal(shorelineSegments(ponds).length,6);
 let shared=0,stitches=0;
 const row=axis.length-1;
 for(const [key,p] of patches){
  const n=p.length-1;
  assert.equal(p[1][1].geo,terrain(p[1][1].x,p[1][1].z));
  assert.equal(interpolatedGround(p,1/n,1/n),p[1][1].geo);
  const right=patches.get(key+1);
  if(right){
   for(let j=0;j<=n;j++)assert(Math.abs(p[j][n].geo-right[j][0].geo)<1e-10);
   shared++;
  }else if(key%row<row-1){
   for(let j=0;j<=n;j++)assert(Math.abs(p[j][n].geo-((1-j/n)*p[0][n].geo+j/n*p[n][n].geo))<1e-10);
   stitches++;
  }
 }
 assert(shared>0&&stitches>0);
 assert.equal(localShorePatches(axis,axis,points,[],terrain).size,0);
});
test('bending stream sections share vertices on both banks; true breaks stay separate',()=>{
 const q=joinedStreamQuads([
  {a:[0,0],b:[0,2],y0:3,y1:3.1,side:[1,0]},
  {a:[0,2],b:[2,4],y0:3.12,y1:3.13,side:[Math.SQRT1_2,-Math.SQRT1_2]},
  {a:[0,11],b:[0,12],y0:4,y1:4.04,side:[1,0]},
 ],1.5);
 assert.equal(q[0][2],q[1][1]);assert.equal(q[0][3],q[1][0]);
 assert.equal(q[1][0][1],3.1);
 assert.notDeepEqual(q[1][2],q[2][1]);
});
