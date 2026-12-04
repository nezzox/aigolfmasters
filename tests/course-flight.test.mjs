import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSurveyFlyover,makeOldCourseFlyover,clearFlyoverEye,flightTreeEnvelope,flightStructureVolumes} from '../course-flight.mjs';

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

const delta=(a,b)=>a.map((v,i)=>v-b[i]);
const mag=v=>Math.hypot(...v);
const normalize=v=>v.map(q=>q/mag(v));
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))*180/Math.PI;

test('rounded route keeps camera velocity and aim continuous at tight turns and the finish',()=>{
 const route=[[0,0],[1,17],[2,34],[28,37],[59,39],[62,84]];
 const fly=makeSurveyFlyover(route,(x,z)=>2*Math.sin(x*.19)+2*Math.cos(z*.13),null,[95,31]);
 let prev=null,priorStep=null,priorTurn=null;
 for(let i=0;i<=720;i++){
   const p=fly(i/720),heading=normalize(delta(p.look,p.eye));
   if(prev){
    const step=delta(p.eye,prev.p.eye),turn=angle(prev.heading,heading);
    assert.ok(turn<2.1,'the focus cannot jump between route legs');
    if(priorTurn!==null)assert.ok(Math.abs(turn-priorTurn)<.24);
    if(priorStep)assert.ok(mag(delta(step,priorStep))<.20);
    priorStep=step;priorTurn=turn;
   }
   prev={p,heading};
 }
 assert.ok(fly(1).eye[2]<route.at(-1)[1]);
 assert.ok(fly(1).look[2]>route.at(-1)[1]);
});

test('Old Course fallback rises before modelled roofs and stays clear of terrain',()=>{
 const roof=([x,z])=>[x,26,z,0,0,0,5];
 const architecture=flightStructureVolumes([[-5,35],[5,35],[0,42]].flatMap(roof),()=>0,new Set([5]));
 assert.ok(architecture.length);
 const ground=(x,z)=>3*Math.exp(-(((z-65)/9)**2));
 const direct=makeOldCourseFlyover([0,10],[2,140],ground,z=>3*Math.sin(z*.036));
 const guarded=makeOldCourseFlyover([0,10],[2,140],ground,z=>3*Math.sin(z*.036),architecture);
 let early=false,roofSeen=false,last=null,lastV=null;
 for(let i=0;i<=600;i++){
   const p=guarded(i/600),a=direct(i/600),[x,y,z]=p.eye;
   if(z<20&&y>a.eye[1]+1)early=true;
   if(z>=35&&z<=42){
     roofSeen=true;assert.ok(y>26+1.5);
   }
   assert.ok(y-ground(x,z)>2.6);
   if(last){
    const v=delta(p.eye,last);
    if(lastV)assert.ok(mag(delta(v,lastV))<.22);
    lastV=v;
   }
   last=p.eye;
 }
 assert(roofSeen&&early);
});
