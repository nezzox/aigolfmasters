import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSurveyFlyover,clearFlyoverEye,flightTreeEnvelope} from '../course-flight.mjs';

test('measured doglegs stay in view and ocean never dips the camera below water',()=>{
 const view=makeSurveyFlyover([[0,0],[0,30],[30,30],[30,80]],()=>-4,2);
 assert.equal(view.total,110);
 assert.deepEqual(view.first,[0,0]);assert.deepEqual(view.last,[30,80]);
 for(let i=0;i<=100;i++){
  const pose=view(i/100);
  assert(pose.eye.every(Number.isFinite));
  assert(pose.look.every(Number.isFinite));
  assert(pose.eye[1]>=9);
  if(i>=30&&i<=45)assert(pose.look[0]>13);
 }
 assert(view(1).look[2]>80);
});
test('repeated points do not cause NaN and a degenerate course fails fast',()=>{
 const fly=makeSurveyFlyover([[0,0],[0,0],[1,1],[1,1]],()=>0);
 assert(fly(.5).eye.every(Number.isFinite));
 assert.throws(()=>makeSurveyFlyover([[0,0],[0,0]],()=>0),/distinct/);
});

test('flyover raises smoothly above real canopy geometry without moving clear shots',()=>{
 const tree=flightTreeEnvelope([100,100,100,0,0,0,0,-1,13,6,0,0,0,0,3,7,5,0,0,0,0],7,0,5);
 assert.equal(tree.top,13);
 assert.equal(tree.radius,3);
 const look=[0,0,40],eye=[0,7,0];
 const raised=clearFlyoverEye(eye,look,[tree]);
 assert(raised[1]>=17.37);
 assert.deepEqual([raised[0],raised[2]],[eye[0],eye[2]]);
 const high=[0,40,0],distant=[35,7,0];
 assert.equal(clearFlyoverEye(high,look,[tree]),high);
 assert.equal(clearFlyoverEye(distant,look,[tree]),distant);
 const sweep=Array.from({length:50},(_,i)=>clearFlyoverEye([i*.5,7,0],[i*.5,0,40],[tree])[1]);
 assert(sweep.every((v,i)=>!i||v<=sweep[i-1]&&sweep[i-1]-v<1));
 assert.equal(sweep.at(-1),7);
});
