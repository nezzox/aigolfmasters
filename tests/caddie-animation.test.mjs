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
 const grab=diff(take.arms[1].hand,take.grip),along=dot(grab,take.handleAxis);
 assert.ok(along/d(take.grip,take.shaftTip)>.80&&along/d(take.grip,take.shaftTip)<.94);
 near(Math.hypot(...grab.map((v,i)=>v-take.handleAxis[i]*along)),0);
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

test('all starter and purchased shafts stay inside the bag until fully clear of the rim',()=>{
 // This assertion reads the pickup's actual rendered shaft geometry, not
 // a second drawing of an assumed bag. Recover the shared mirrored origin.
 const center=bagCameraFocus(tee,pin,.50).map((v,i)=>tee[i]+(v-tee[i])/.52);
 const base=height(...center),radial=p=>Math.hypot(p[0]-center[0],p[2]-center[1]);
 const checked=new Set();
 for(const club of [...starterClubs,...shopClubs]){
  const swingClub=club.kind==='putter'?'putt':'full';
  const inspect=t=>play(t,{swingClub,selectedClub:club});
  const buttOf=p=>p.grip.map((v,i)=>v-.126*p.handleAxis[i]);
  const stored=inspect(0),grasp=inspect(.47);
  assert.ok(d(grasp.grip,stored.grip)<1e-5,club.id+' moves at grasp');
  assert.ok(d(grasp.shaftTip,stored.shaftTip)<1e-5,club.id+' head moves at grasp');
  assert.ok(grasp.arms[1].hand[1]-base>.979,club.id+' reaches into the bag');
  assert.ok(buttOf(stored)[1]-base>=.050,club.id+' penetrates the bottom');
  assert.ok(buttOf(inspect(.651))[1]-base>=.976,club.id+' withdraws without clearing the mouth');
  const key=club.slot+':'+club.kind;
  if(checked.has(key))continue; // Commercial tags only tint an identical slot/shape.
  checked.add(key);
  for(let i=0;i<130;i++){
   const t=i*.00775,p=inspect(t),b=buttOf(p);
   for(let j=0;j<=32;j++){
    const point=b.map((v,k)=>v+(p.shaftTip[k]-v)*j/32),y=point[1]-base;
    if(y<.022||y>.916)continue;
    const distance=radial(point);
    if(t<=.651)assert.ok(distance<.127,club.id+' clips the outer shell in extraction at '+t);
    else assert.ok(distance>.192,club.id+' crosses back through the bag at '+t);
   }
  }
 }
 assert.equal(checked.size,14);
});
