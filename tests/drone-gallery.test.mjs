import test from 'node:test';
import assert from 'node:assert/strict';
import {dronePose,droneViewport} from '../drone-cam.mjs';
import {dronePlayerPosition,galleryBatch} from '../gallery-feed.mjs';

test('drone aperture follows layout, device scale and top-to-bottom coordinate conversion',()=>{
 const rect={left:35,top:150,width:240,height:135,viewWidth:1200,viewHeight:800};
 assert.deepEqual(droneViewport(rect,1800,1200),[53,772,360,203]);
 assert.equal(droneViewport(null,1800,1200),null);
 assert.equal(droneViewport({...rect,left:1150},1800,1200),null);
});

test('drone follows its ground-relative golfer, settles smoothly, and cuts to a new lie',()=>{
 const ground=(x,z)=>x*.13+z*.04;
 const a=dronePose([110,250],[115,285],5000,ground);
 assert(a.eye[1]>ground(a.eye[0],a.eye[2])+1);
 assert(a.look[1]>ground(a.look[0],a.look[2])+.8);
 assert(Math.hypot(a.eye[0]-a.look[0],a.eye[2]-a.look[2])>2.9);
 const b=dronePose([110,250],[120,290],5070,ground,a);
 assert(Math.hypot(b.eye[0]-a.eye[0],b.eye[2]-a.eye[2])<.6);
 const moved=dronePose([110,303],[110,345],5140,ground,b);
 assert(moved.look[2]>302);
});

test('in a shared replay the camera does not reveal the result of the pending local shot',()=>{
 const self={id:'a',ball:[4,70]};
 const own={from:[1,15],end:self.ball,playerId:self.id},peer={from:[2,30],end:[0,80],playerId:'b'};
 assert.deepEqual(dronePlayerPosition(self,null),self.ball);
 assert.deepEqual(dronePlayerPosition(self,{queue:[peer,own],index:1,current:peer}),own.from);
 assert.deepEqual(dronePlayerPosition(self,{queue:[own,peer],index:2,current:peer}),self.ball);
});

test('3 to 5 distinct reactions per event, seed-matched and not duplicated inside a burst',()=>{
 const counts=new Set();
 for(let i=1;i<=180;i++){
  const event={type:'shot',result:'stopped',lie:'tee',loft:true,total:191,carry:170,rollout:21};
  const key='stroke:2:'+i,batch=galleryBatch('weekly',key,event);
  counts.add(batch.length);
  assert(batch.length>=3&&batch.length<=5);
  assert.equal(new Set(batch.map(x=>x.text)).size,batch.length);
  assert.equal(new Set(batch.map(x=>x.name)).size,batch.length);
  assert.deepEqual(batch,galleryBatch('weekly',key,event));
 }
 assert.deepEqual([...counts].sort(),[3,4,5]);
});
