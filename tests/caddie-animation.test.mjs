import test from 'node:test';
import assert from 'node:assert/strict';
import {bagCameraFocus,drawRobot,robotPose,swingAnimation,SWING_IMPACT} from '../robot3d.mjs';
import {starterClubs,shopClubs} from '../equipment.mjs';
import {height,tee,pin} from '../course.mjs';

const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const d=(a,b)=>Math.hypot(...diff(a,b));
const dot=(a,b)=>a.reduce((p,v,i)=>p+v*b[i],0);
const address={robot:tee,aim:pin,selectedClub:starterClubs[0],phase:'swing'};
const play=(pickupProgress,props={})=>robotPose({...address,...props,pickupProgress});
const near=(x,y,n=1e-5)=>assert.ok(Math.abs(x-y)<n,`${x} != ${y}`);

test('caddie pickup walks on planted alternate steps, grips the selected shaft and returns seamlessly',()=>{
 const idle=play(0),walk=play(.22),take=play(.47),carry=play(.61),reset=play(1),stance=robotPose(address);
 assert.equal(idle.showClub,false);assert.equal(walk.showClub,false);assert.equal(take.showClub,true);
 assert.ok(d(walk.hip,idle.hip)>.43&&d(take.hip,idle.hip)>.83);
 const initialToes=idle.legs.map(l=>l.toe),walkToes=play(.069).legs.map(l=>l.toe);
 near(d(initialToes[0],walkToes[0]),0);
 assert.ok(d(initialToes[1],walkToes[1])>.10);
 near(dot(diff(take.arms[1].hand,take.grip),take.handleAxis),.72*d(take.grip,take.shaftTip));
 assert.ok(carry.shaftTip[1]-take.shaftTip[1]>.35);
 for(const key of ['hip','chest','head','grip','shaftTip'])near(d(reset[key],stance[key]),0);
 for(let i=0;i<2;i++){
  for(const key of ['hand','wrist','elbow'])assert.ok(d(reset.arms[i][key],stance.arms[i][key])<.009);
  for(const key of ['toe','heel','knee'])assert.ok(d(reset.legs[i][key],stance.legs[i][key])<.009);
 }
 assert.ok(d(bagCameraFocus(tee,pin,.5),tee)>.7);
 assert.deepEqual(bagCameraFocus(tee,pin,1),tee);
});
test('draw, fade, hook, slice, punch, pitch, chip, lob, bunker keep exact ball contact and distinct swings',()=>{
 const samples=['full','draw','hook','fade','slice','pitch','chip','lob','bunker','punch'];
 const moves=new Set();
 for(const animation of samples){
  const at=t=>robotPose({...address,swingAnimation:animation,swingProgress:t});
  const impact=at(SWING_IMPACT),top=at(.49),finish=at(.90);
  assert.ok(d(impact.clubHead,[tee[0],height(...tee)+.055,tee[1]])<1e-5);
  assert.ok(d(at(SWING_IMPACT-.001).clubHead,at(SWING_IMPACT+.001).clubHead)<.13);
  assert.ok([...top.grip,...finish.grip].every(Number.isFinite));
  moves.add([...top.grip,...finish.grip].map(x=>x.toFixed(5)).join());
 }
 assert.equal(moves.size,samples.length);
 const s={from:tee,target:pin,club:starterClubs[0]};
 assert.equal(swingAnimation({...s,curve:48}),'slice');
 assert.equal(swingAnimation({...s,curve:-47}),'hook');
 assert.equal(swingAnimation({...s,curve:16}),'fade');
 assert.equal(swingAnimation({...s,curve:-16}),'draw');
 assert.equal(swingAnimation({...s,club:starterClubs[4]}),'putt');
});
test('bag and hand-held purchased club mesh render across the grab transition',()=>{
 const selectedClub=shopClubs.find(c=>c.kind==='wedge'),stats=[];
 for(const [pickupProgress,phase] of [[0,'plan'],[.46,'swing'],[.48,'swing'],[.79,'swing'],[null,'swing']]){
  let count=0;audit();
  function audit(){drawRobot([],{...address,selectedClub,pickupProgress,phase},{
    triSurface:(_,c,f,ps,ns)=>{assert.ok([...c,...ps.flat(),...ns.flat()].every(Number.isFinite));count++;},
  });}
  stats.push(count);
 }
 assert.ok(stats[0]>12000);
 assert.ok(stats[2]>stats[1]);
 assert.ok(stats[4]>=stats[2]);
});
