import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,relaxedHandPose} from '../robot3d.mjs';
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const root={robot:[1,15],aim:[-20,110],planningIdle:true,phase:'plan'};

test('both unarmed thumbs are forward of the index and little fingers during the idle dance',()=>{
 for(const phase of ['plan','waiting'])for(let i=0;i<64;i++){
  const pose=robotPose({...root,phase,idleTime:i/16});
  for(const [j,arm] of pose.arms.entries()){
   const side=j===0?1:-1,{frame,fingers,thumb}=relaxedHandPose(pose,arm,side);
   const [wrist,across,reach,palm]=frame;
   assert(dot(across,pose.torsoFront)>.5,'forward hand edge remains toward the front of the golfer');
   assert(dot(palm,pose.torsoSide)*side<-.5,'palm faces inward on both sides');
   const u=p=>dot(minus(p,wrist),across);
   const v=p=>dot(minus(p,wrist),reach);
   assert(u(thumb.at(-1))>u(fingers[0].at(-1))+.006);
   assert(u(fingers[0][0])>u(fingers[3][0]));
   assert(v(thumb.at(-1))<v(fingers[0].at(-1))-.025);
   assert(fingers.every(f=>dot(minus(f.at(-1),f[0]),palm)>.016));
  }
 }
});

test('the idle hand frame does not replace the authored two-handed club grip',()=>{
 const setup={...root,phase:'swing',swingProgress:.48};
 assert.deepEqual(robotPose(setup).arms,robotPose({...setup,planningIdle:false}).arms);
 assert(robotPose(setup).arms.every(a=>a.glove?.thumb.length===5));
});
