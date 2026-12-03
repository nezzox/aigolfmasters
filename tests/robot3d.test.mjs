import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,drawRobot,SWING_IMPACT} from '../robot3d.mjs';
import {height} from '../course.mjs';

const len=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const near=(x,y,n=1e-5)=>assert.ok(Math.abs(x-y)<n,`${x} != ${y}`);
const scene={robot:[1,15],aim:[-20,110],parts:[
 {model:8,color:'#d5b970'},{model:17,color:'#769b82'},
 {model:3,color:'#749377'},{model:11,color:'#758384'},
]};

for(const swingClub of ['full','putt']){
 test(swingClub+' keeps club length, both hands fixed to shaft, and feet planted',()=>{
  const base=robotPose({...scene,swingClub,swingProgress:0});
  for(let i=0;i<=200;i++){
   const p=robotPose({...scene,swingClub,swingProgress:i/200});
   near(len(p.grip,p.clubHead),p.shaftLength);
   near(len(p.arms[0].hand,p.arms[1].hand),.09);
   for(const a of p.arms){
    assert.ok(len(a.shoulder,a.elbow)<.50);
    assert.ok(len(a.elbow,a.hand)<.49);
   }
   for(let j=0;j<2;j++){
    near(p.legs[j].toe[0],base.legs[j].toe[0]);near(p.legs[j].toe[2],base.legs[j].toe[2]);
    near(p.legs[j].toe[1],height(p.legs[j].toe[0],p.legs[j].toe[2])+.055);
   }
  }
 });
 test(swingClub+' strikes ball center at exact transition, with no reset',()=>{
  const p=robotPose({...scene,swingClub,swingProgress:SWING_IMPACT});
  near(p.clubHead[0],scene.robot[0]);near(p.clubHead[2],scene.robot[1]);
  near(p.clubHead[1],height(...scene.robot)+.055);
  const a=robotPose({...scene,swingClub,swingProgress:SWING_IMPACT-.001});
  const b=robotPose({...scene,swingClub,swingProgress:SWING_IMPACT+.001});
  assert.ok(len(a.clubHead,b.clubHead)<.13);
 });
}
test('full swing visibly shifts and pivots, putting stays quiet',()=>{
 const top=robotPose({...scene,swingProgress:.48}),address=robotPose(scene),finish=robotPose({...scene,swingProgress:.87});
 assert.ok(top.clubHead[1]>address.clubHead[1]+1.3);
 assert.ok(finish.clubHead[1]>address.clubHead[1]+1.1);
 assert.ok(Math.abs(top.chestYaw-finish.chestYaw)>1.5);
 assert.ok(finish.legs[1].heel[1]>address.legs[1].heel[1]+.09);
 const putt=robotPose({...scene,swingClub:'putt',swingProgress:.9});
 assert.ok(putt.clubHead[1]<address.clubHead[1]+.35);
 assert.ok(Math.abs(putt.chestYaw)<.2);
});
test('meshes are finite, colored, stable and respect component cosmetics',()=>{
 const tri=(arr,c,...ps)=>{for(const p of ps)arr.push(...p,...c);};
 const a=[],b=[];
 drawRobot(a,{...scene,swingProgress:.73},{tri});
 const parts=scene.parts.map((p,i)=>({...p,model:49-i,color:'#12bbeb'}));
 drawRobot(b,{...scene,parts,swingProgress:.73},{tri});
 assert.ok(a.length>6000 && a.length%18===0 && a.every(Number.isFinite));
 assert.notDeepEqual(a,b);
});
