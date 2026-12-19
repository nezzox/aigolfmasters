import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,drawRobot,robotHelmetCenter,ROBOT_HEAD_SCALE} from '../robot3d.mjs';
import {tee,pin} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';

const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>a.map(v=>v/Math.hypot(...a));
const base={robot:tee,aim:pin,hideBag:true,
 parts:['#ff1111','#222222','#11ff11','#222222'].map((color,model)=>({color,model}))};

test('a convex posterior helmet silhouette stays rounded while the visor faces down',()=>{
 for(const mode of [
  {phase:'swing',swingProgress:0},{phase:'swing',swingProgress:.48},
  {phase:'swing',swingProgress:.67,swingClub:'putt'},{phase:'plan',planningIdle:true,idleTime:1.75}
 ]){
  const state={...base,...mode},p=robotPose(state),headCenter=robotHelmetCenter(p),rear=new Map();
  drawRobot([],state,{triSurface:(_,rgb,finish,tri)=>{
   if(finish!=='matte'||rgb[0]<.5||rgb[0]<rgb[1]*2||rgb[0]<rgb[2]*2)return;
   for(const v of tri){
    // Undo the documented uniform scale and chin-anchor translation so
    // this still verifies exactly the original sampled contour and tolerances.
    const rel=sub(v,headCenter).map(n=>n/ROBOT_HEAD_SCALE);
    const x=dot(rel,p.headSide),y=dot(rel,p.headUp),z=dot(rel,p.gaze);
    if(Math.abs(x)<.00001&&z<.015)rear.set(y.toFixed(7),Math.min(rear.get(y.toFixed(7))??Infinity,z));
   }
  }});
  const profile=[...rear].map(([y,z])=>[Number(y),z]).sort((a,b)=>a[0]-b[0]);
  assert.ok(profile.length>=26,'sample the full helmet from lower pole to crown');
  assert.ok(profile.at(-1)[0]-profile[0][0]<.208,'the crown and chin do not form a tall capsule');
  assert.ok(profile.every(([y,z])=>y>-.094&&z>-.071),'the rear and nape stay tucked in');
  let prior=-Infinity;
  for(let i=1;i<profile.length;i++){
   const [y,z]=profile[i],[prevY,prevZ]=profile[i-1],slope=(z-prevZ)/(y-prevY);
   assert.ok(slope>=prior-.006,'the rear contour must not swell into a separate lobe');
   prior=slope;
  }
 }
});

test('the tapered neck ends inside the lower shell instead of flaring up to its center',()=>{
 for(const mode of [
  {phase:'plan',planningIdle:true,idleTime:1},{phase:'swing',swingProgress:0},
  {phase:'swing',swingProgress:.67},{phase:'swing',swingClub:'putt',swingProgress:.67},
  {studio:true},{phase:'swing',pickupProgress:.55,hideBag:false,selectedClub:starterClubs[0]}
 ]){
  const state={...base,...mode},p=robotPose(state),neckBase=p.chest.map((v,i)=>.08*v+.92*p.neck[i]);
  const axis=unit(sub(p.head,neckBase)),vertices=[];
  // Track the torso palette response, not absolute brightness: the
  // graphite collar still belongs to the neck even when its dye is dark.
  const neutral=state.parts.map((part,i)=>i===2?{...part,color:'#111111'}:part);
  const channel=[];
  drawRobot([],{...state,parts:neutral},{triSurface:(_,rgb)=>channel.push(rgb[1])});
  let cursor=0;
  drawRobot([],state,{triSurface:(_,rgb,finish,tri)=>{
   const response=rgb[1]-channel[cursor++];
   if(finish!=='matte'||!(response>.005))return;
   for(const v of tri){
    const rel=sub(v,p.head),along=dot(rel,axis);
    vertices.push({along,radial:Math.hypot(...rel.map((u,i)=>u-along*axis[i]))});
   }
  }});
  assert.equal(cursor,channel.length,'changing torso pigment keeps the same surface topology');
  const top=Math.max(...vertices.map(v=>v.along));
  assert.ok(top>-.055&&top<-.025,'the neck must stop within the lower head');
  assert.ok(vertices.filter(v=>v.along>top-.02).every(v=>v.radial<.036),'the hidden end must not flare out');
 }
});

test('a head looking at the ball does not pitch into a fold against the neck',()=>{
 for(const swingClub of ['full','putt']){
  let prev;
  for(let i=0;i<=120;i++){
   const gaze=robotPose({...base,phase:'swing',swingClub,swingProgress:i/120}).gaze;
   const down=Math.asin(-gaze[1])*180/Math.PI;
   if(i===0)assert.ok(down>35,'address still visibly looks down at the ball');
   assert.ok(down<48.0001,'the head pitch remains below the anatomical limit');
   if(prev)assert.ok(dot(prev,gaze)>.995,'head tracking does not snap during release');
   prev=gaze;
  }
 }
});
