import test from 'node:test';
import assert from 'node:assert/strict';
import {fitSwingClub,robotPose,SWING_IMPACT} from '../robot3d.mjs';
import {PHYSICAL_BALL_RADIUS as ballRadius} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {tee,pin,height} from '../course.mjs';

const slot=name=>starterClubs.find(c=>c.slot===name);
const diff=(a,b)=>a.map((v,i)=>v-b[i]),dist=(a,b)=>Math.hypot(...diff(a,b));
const sum=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n);
const unit=a=>mul(a,1/Math.hypot(...a));
const eps=1e-7;
const setups=[
 ['full','driver',-.045],['draw','wood-3',.085],['full','iron-7',-.17],
 ['bunker','wedge-sw',.27],['chip','wedge-sw',-.25],['putt','putter',.013],
];

test('a different fit on each lie keeps the true shaft rigid and the visible face at the ball',()=>{
 for(const [animation,club,slope] of setups){
  const sw={phase:'swing',robot:tee,aim:pin,hideBag:true,swingClub:animation==='putt'?'putt':'full',swingAnimation:animation,selectedClub:slot(club)};
  const f=unit([pin[0]-tee[0],0,pin[1]-tee[1]]),side=[f[2],0,-f[0]],base=height(...tee)-.042;
  const groundHeight=(x,z)=>base+slope*((x-tee[0])*side[0]+(z-tee[1])*side[2]);
  const ballCentreY=base+ballRadius,swingFit=fitSwingClub({...sw,groundHeight,ballCentreY});
  const pose=t=>robotPose({...sw,swingFit,groundHeight,swingProgress:t});
  const address=pose(0),hit=pose(SWING_IMPACT);
  assert(Math.abs(swingFit.shaftAdjustment)<=.045+eps);
  assert(Math.abs(swingFit.shaftAdjustment)>.006);
  const target=[tee[0],ballCentreY,tee[1]];
  const face=sum(hit.clubHead,mul(hit.bladeF,.005-.027));
  assert(Math.abs(dist(face,target)-ballRadius)<eps,animation+' face must touch the visible sphere');
  const length=dist(address.grip,address.shaftTip);
  assert(length>.77&&length<1.12,animation+" fitted shaft length "+length);
  for(let i=0;i<=100;i++){
   const p=pose(i/100);
   assert(Math.abs(dist(p.grip,p.shaftTip)-length)<eps,animation+' shaft length varies');
   for(const leg of p.legs)assert(dist(leg.hip,leg.ankle)<.9,animation+" leg reach "+dist(leg.hip,leg.ankle)+" at "+i);
   assert(p.arms.every(a=>dist(a.shoulder,a.wrist)<.65),animation+' wrist reach');
  }
 }
});

test('gripped club does not collapse during the transfer into fitted address',()=>{
 const state={phase:'swing',robot:tee,aim:pin,swingClub:'full',swingAnimation:'bunker',selectedClub:slot('wedge-sw'),swingProgress:0};
 const groundHeight=(x,z)=>height(...tee)-.04+.15*(x-tee[0]);
 const swingFit=fitSwingClub({...state,groundHeight,ballCentreY:groundHeight(...tee)+ballRadius});
 const p0=robotPose({...state,groundHeight,swingFit,pickupProgress:.85});
 const p1=robotPose({...state,groundHeight,swingFit,pickupProgress:1});
 const limits=[dist(p0.grip,p0.shaftTip),dist(p1.grip,p1.shaftTip)].sort((a,b)=>a-b);
 for(let i=85;i<=100;i++){
  const p=robotPose({...state,groundHeight,swingFit,pickupProgress:i/100}),d=dist(p.grip,p.shaftTip);
  assert(d>=limits[0]-eps&&d<=limits[1]+eps);
 }
 const address=robotPose({...state,groundHeight,swingFit});
 assert(dist(p1.shaftTip,address.shaftTip)<eps);
 assert(dist(p1.grip,address.grip)<eps);
});
