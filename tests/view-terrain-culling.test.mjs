import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainClipPlanes,terrainTileVisible} from '../view3d.mjs';
test('terrain culling keeps every tile that touches the visible frustum',()=>{
 const eye=[5,4,0],planes=terrainClipPlanes([0,0,-1],[1,0,0],[0,1,0],1,.6);
 const box=(x,y,z,a=1,b=1,c=1)=>({center:[x,y,z],half:[a,b,c]});
 const vis=box=>terrainTileVisible(box,eye,planes);
 assert(vis(box(5,4,4)));
 assert(vis(box(11,4,4,2,1,2)));
 assert(vis(box(5,-3,10,1,2,1)));
 assert(vis(box(5,-1,-1,4,6,2)));
 assert(!vis(box(5,4,-4)));assert(!vis(box(23,4,5)));assert(!vis(box(5,-20,1)));
 for(let i=0;i<80;i++){
   const yaw=i*.61,k=[Math.cos(yaw),0,Math.sin(yaw)],r=[-k[2],0,k[0]],u=[0,1,0];
   const rotated=terrainClipPlanes(k,r,u,1,.6);
   const t=10+i*.1, inside=eye.map((v,j)=>v-k[j]*t+r[j]*.9*t+u[j]*.55*t);
   assert(terrainTileVisible(box(...inside),eye,rotated));
 }
});

test('high resolution avoids a redundant full-screen resolve only with hardware multisampling',async()=>{
 const {needsEdgeResolve}=await import('../antialias.mjs');
 assert(needsEdgeResolve(1920,1080,4));
 assert(needsEdgeResolve(3440,1440,0));
 assert(needsEdgeResolve(3440,1440,2));
 assert(!needsEdgeResolve(3440,1440,4));
 assert(!needsEdgeResolve(5120,1440,4));
});
