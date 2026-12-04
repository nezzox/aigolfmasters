import test from 'node:test';
import assert from 'node:assert/strict';
import {MAT} from '../world-art.mjs';
import {addressCamera,planningCamera} from '../course-camera.mjs';
import {clearShotEye,makeShotOccluders,shotSightBlocked,gameplayCameraGuard,shotProtectionTargets} from '../shot-camera-clearance.mjs';

const flat=()=>0;
const ball=[0,.02135,0];
const tri=(material,...p)=>p.flatMap(x=>[...x,0,0,0,material]);
function wall(z,y=2.9,w=1.3,material=MAT.stone){
 const a=[-w,0,z],b=[w,0,z],c=[w,y,z],d=[-w,y,z];
 return [...tri(material,a,b,c),...tri(material,a,c,d)];
}

test('planning and address cameras use clear lines beside a wall or intervening branches',()=>{
 const robot=[0,0],aim=[16,110];
 const targets=shotProtectionTargets(ball,robot,aim,flat,'swing');
 for(const pose of [planningCamera(robot,ball[1],flat),...([0,.48,.67,.95].map(t=>addressCamera(robot,aim,ball[1],t,true)))]){
  for(const occlusion of [makeShotOccluders([],wall(-3)),makeShotOccluders(wall(-3,4,1.3,MAT.treeLeaves),[])]){
   assert(occlusion.ray(pose.eye,ball));
   const moved=clearShotEye(pose.eye,targets,flat,occlusion);
   assert(moved[2]<0,'stay on the original side of the shot');
   assert(targets.every(p=>!shotSightBlocked(moved,p,flat,occlusion)));
  }
 }
});

test('short grass, distant objects and open camera frames do not cause unnecessary corrections',()=>{
 const eye=[0,2,-5],watch=makeShotOccluders(wall(-3,5,3,MAT.grassBlade),wall(3));
 assert.equal(watch.ray(eye,ball),false);
 assert.equal(clearShotEye(eye,[ball],flat,watch),eye);
});

test('terrain ridges are checked between the lens and the ball, not just beneath the camera',()=>{
 const eye=[0,1.9,-5],ridge=(x,z)=>Math.max(0,2.4-Math.abs(z+3)*1.8-Math.abs(x)*2.5);
 assert(shotSightBlocked(eye,ball,ridge));
 const moved=clearShotEye(eye,[ball],ridge);
 assert(!shotSightBlocked(moved,ball,ridge));
});

test('ball tracking keeps a clear lens and eases back to its normal angle when the obstacle passes',()=>{
 const obstacle=makeShotOccluders([],wall(-3,2.8,1.35));
 const guard=gameplayCameraGuard(obstacle,flat);
 const shifted=guard([0,2,-5],[ball],0);
 assert(!obstacle.ray(shifted,ball));
 const unobstructed=[4,2,-5],later=[4,.02135,0];
 const first=guard(unobstructed,[later],16);
 assert.notDeepEqual(first,unobstructed);
 let last=first;
 for(let t=32;t<1600;t+=16){
  const next=guard(unobstructed,[later],t);
  assert(!obstacle.ray(next,later));
  assert(Math.hypot(...next.map((p,i)=>p-last[i]))<.45);
  last=next;
 }
 assert(Math.hypot(...last.map((p,i)=>p-unobstructed[i]))<.001);
 const targets=shotProtectionTargets([20,1,25],[0,0],[0,20],flat,'flight');
 assert.deepEqual(targets,[[20,1,25]]);
});

test('Prestwick Railway: the clubhouse wall does not fill the mobile tee camera',()=>{
 // This is the actual face struck by the old first-tee sightline, in
 // the hole's local coordinates (tee z 10); retain the wall in the scene.
 const wall=tri(MAT.stone,[-25.34,-.50,1.59],[11.60,.33,6.77],[11.60,4.93,6.77]);
 const index=makeShotOccluders([],wall);
 const tee=[0,10],aim=[0,318],teeBall=[0,.02135,10];
 const pose=planningCamera(tee,teeBall[1],flat,true);
 const targets=shotProtectionTargets(teeBall,tee,aim,flat,'plan');
 assert(targets.some(p=>index.ray(pose.eye,p)),'reproduces the old wall obstruction');
 const fixed=clearShotEye(pose.eye,targets,flat,index);
 assert(targets.every(p=>!shotSightBlocked(fixed,p,flat,index)));
 assert(fixed[2]<tee[1],'the camera stays behind the tee');
});
