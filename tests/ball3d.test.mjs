import test from 'node:test';
import assert from 'node:assert/strict';
import {ballSphere,visibleBallRadius,ballRotationTrack,interpolatedBallRotation} from '../ball3d.mjs';

test('golf ball is a closed outward-facing sphere with multiple latitude bands',()=>{
 const verts=ballSphere();
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const edges=new Map();
 for(let i=0;i<verts.length;i+=3){
  const [a,b,c]=verts.slice(i,i+3);
  const normal=cross(sub(b,a),sub(c,a));
  assert(normal.reduce((t,v,k)=>t+v*a[k],0)>0,'outward non-degenerate face');
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   assert(Math.abs(Math.hypot(...p)-1)<1e-12);
   const id=[p.join(','),q.join(',')].sort().join('/');
   edges.set(id,(edges.get(id)??0)+1);
  }
 }
 assert(new Set(verts.map(v=>v[1])).size>=20);
 assert([...edges.values()].every(n=>n===2));
});

test('legacy renderer calls keep the same regulation radius in every phase and lie',()=>{
 for(const phase of ['plan','swing','flight','waiting']){
  for(const distance of [.5,6,40,Infinity]){
   for(const toCup of [.03,1.3,2.4,8,340]){
    assert.equal(visibleBallRadius(distance,phase,toCup)*2,.0427);
   }
  }
 }
});

test('putt paint rolls forward, stays unit length and freezes at rest',()=>{
 const path=[{x:0,z:0},{x:0,z:.021,phase:'roll'},{x:0,z:.042,phase:'roll'},{x:0,z:.042,phase:'rest'}];
 const track=ballRotationTrack(path);
 assert(track[1][0]>0);assert(track[2][0]>track[1][0]);
 assert.deepEqual(track[2],track[3]);
 assert(Math.abs(Math.hypot(...interpolatedBallRotation(track,1,.43))-1)<1e-12);
});

test('a medium-speed roll rotates by the real distance, without a premature spin clamp',()=>{
 const radius=.02135,step=radius*2.1;
 const track=ballRotationTrack([{x:0,z:0,phase:'roll'},{x:0,z:step,phase:'roll'}],0,radius);
 assert(Math.abs(2*Math.acos(track[1][3])-2.1)<1e-12);
 const midway=interpolatedBallRotation(track,0,.5);
 assert(Math.abs(2*Math.acos(midway[3])-1.05)<1e-12);
});
