import test from 'node:test';
import assert from 'node:assert/strict';
import {bagCameraFocus,drawRobot,robotPose,swingAnimation,SWING_IMPACT} from '../robot3d.mjs';
import {starterClubs,shopClubs} from '../equipment.mjs';
import {height,tee,pin} from '../course.mjs';

const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const d=(a,b)=>Math.hypot(...diff(a,b));
const dot=(a,b)=>a.reduce((p,v,i)=>p+v*b[i],0);
// Sample the rendered solid at the strike point rather than requiring a
// particular triangle fan. Each ray is local to the same club/ball frame.
function clubCoordinates(pose){
 const origin=pose.clubHead.map((v,i)=>v-.022*pose.bladeF[i]);
 const basis=[pose.clubSide,pose.bladeUp,pose.bladeF];
 return q=>basis.map(axis=>dot(diff(q,origin),axis));
}
const strikeSamples=[[0,0],[-.008,-.004],[.008,-.004],[-.008,.004],[.008,.004]];
function faceDepth(mesh,[x,y]){
 let nearest=-Infinity;
 for(const [a,b,c] of mesh){
  const area=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(area)<1e-10)continue;
  const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/area;
  const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/area;
  const w=1-u-v;
  if(Math.min(u,v,w)>=-1e-7)nearest=Math.max(nearest,u*a[2]+v*b[2]+w*c[2]);
 }
 return nearest;
}
function assertSolidStrike(mesh){
 near(faceDepth(mesh,strikeSamples[0]),0,1e-5);
 for(const sample of strikeSamples.slice(1))assert.ok(Math.abs(faceDepth(mesh,sample))<.007,
   'strike point is surrounded by a solid face');
}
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
 assert.ok(along>0&&along<d(take.grip,take.shaftTip),'grasp lies between the grip and club head');
 assert.ok(take.arms[1].hand[1]-take.pickup.opening[1]>.079,'fingers remain above the divider');
 near(d(take.arms[1].hand,take.pickup.grab),0);
 near(Math.hypot(...grab.map((v,i)=>v-take.handleAxis[i]*along)),0);
 assert.ok(carry.shaftTip[1]-take.shaftTip[1]>.35);
 for(const key of ['hip','chest','head','grip','shaftTip','pelvisUp','hipLine'])near(d(reset[key],stance[key]),0);
 reset.spine.forEach((frame,i)=>frame.forEach((v,j)=>near(d(v,stance.spine[i][j]),0)));
 for(let i=0;i<2;i++){
  for(const key of ['hand','wrist','elbow'])assert.ok(d(reset.arms[i][key],stance.arms[i][key])<.009);
  for(const key of ['toe','heel','knee'])assert.ok(d(reset.legs[i][key],stance.legs[i][key])<.009);
 }
 assert.ok(d(bagCameraFocus(tee,.5),tee)>.7);
 assert.deepEqual(bagCameraFocus(tee,1),tee);
});
test('bag sits farther behind the golfer while the pickup still reaches the correct divider',()=>{
 const setup=play(.47),tee3=[tee[0],setup.pickup.opening[1],tee[1]];
 const distance=d(setup.pickup.opening,tee3);
 assert(distance>1.92&&distance<2.22,'the bag leaves about two metres from the ball');
 assert(d(setup.arms[1].hand,setup.pickup.grab)<1e-5);
 assert(d(setup.arms[1].shoulder,setup.arms[1].wrist)<.70);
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
 const center=bagCameraFocus(tee,.50).map((v,i)=>tee[i]+(v-tee[i])/.52);
 const base=height(...center),radial=p=>Math.hypot(p[0]-center[0],p[2]-center[1]);
 const checked=new Set();
 const packed=starterClubs.map(selectedClub=>play(0,{selectedClub,swingClub:selectedClub.kind==='putter'?'putt':'full'}));
 for(const club of [...starterClubs,...shopClubs]){
  const swingClub=club.kind==='putter'?'putt':'full';
  const inspect=t=>play(t,{swingClub,selectedClub:club});
  const buttOf=p=>p.pickup.butt;
  const stored=inspect(0),grasp=inspect(.47);
  assert.ok(d(grasp.grip,stored.grip)<1e-5,club.id+' moves at grasp');
  assert.ok(d(grasp.shaftTip,stored.shaftTip)<1e-5,club.id+' head moves at grasp');
  const hand=grasp.arms[1].hand;
  assert.ok(hand[1]-base>.979,club.id+' reaches into the bag');
  for(const other of packed){
   if(other.pickup.slot===grasp.pickup.slot)continue;
   const shift=(hand[1]-other.grip[1])/other.handleAxis[1];
   const steel=other.grip.map((v,i)=>v+shift*other.handleAxis[i]);
   assert.ok(d(hand,steel)>.029,club.id+' reaches toward a neighbouring shaft');
  }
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

test('packed shafts lean in visibly different directions without crossing neighboring grips',()=>{
 const center=bagCameraFocus(tee,.50).map((v,i)=>tee[i]+(v-tee[i])/.52),floor=height(...center);
 const bag=starterClubs.map(selectedClub=>play(0,{selectedClub,swingClub:selectedClub.kind==='putter'?'putt':'full'}));
 const tilts=bag.map(p=>Math.acos(p.handleAxis[1])*180/Math.PI);
 assert.ok(Math.max(...tilts)>5&&Math.max(...tilts)-Math.min(...tilts)>4);
 assert.ok(new Set(tilts.map(t=>t.toFixed(1))).size>=10);
 const section=(p,y)=>{
  const t=(floor+y-p.grip[1])/p.handleAxis[1];
  return floor+y>=p.pickup.butt[1]?p.grip.map((v,k)=>v+p.handleAxis[k]*t):null;
 };
 for(let i=0;i<bag.length;i++)for(let j=i+1;j<bag.length;j++){
  for(let y=.050;y<=.900;y+=.003){
   const a=section(bag[i],y),b=section(bag[j],y);
   if(a&&b)assert.ok(d(a,b)>.032,'adjacent rubber grips must not overlap');
  }
 }
});

test('each club family has a smooth distinct solid face at the established strike point',()=>{
 const chosen=['driver','wood','hybrid','iron','wedge','putter'].map(kind=>starterClubs.find(c=>c.kind===kind));
 const shapeExtents=[];
 for(const club of chosen){
  const at={...address,selectedClub:club,swingClub:club.kind==='putter'?'putt':'full',swingProgress:SWING_IMPACT};
  const project=clubCoordinates(robotPose(at));
  const dimensions=[[],[],[]],curved=new Set(),mesh=[];
  drawRobot([],at,{triSurface:(_,c,f,ps,ns)=>{
   const local=ps.map(project);
   if(local.some(q=>Math.hypot(...q)>.124))return;
   if(f==='metal')mesh.push(local);
   if(d(ns[0],ns[1])>.024&&d(ns[0],ns[2])>.024)curved.add(ns[0].map(v=>Math.round(v*20)).join(','));
   for(const q of local)for(let i=0;i<3;i++)dimensions[i].push(q[i]);
  }});
  assertSolidStrike(mesh);
  assert.ok(curved.size>=100,club.kind+' face, shoulders and crown should be smoothly curved');
  shapeExtents.push(dimensions.map(values=>Math.round((Math.max(...values)-Math.min(...values))*1000)).join(','));
 }
 assert.equal(new Set(shapeExtents).size,6);
});


test('changing shot direction leaves the parked bag and its pickup in the same world location',()=>{
 const club=starterClubs[0];
 for(const robot of [tee,[pin[0]-6,pin[1]+4]]){
  const at=(pickupProgress,aim)=>play(pickupProgress,{robot,aim,selectedClub:club});
  const aimA=[robot[0]-25,robot[1]+20],aimB=[robot[0]+20,robot[1]-25];
  for(const t of [0,.22,.47,.65]){
   const a=at(t,aimA),b=at(t,aimB);
   for(const key of ['hip','grip','shaftTip'])near(d(a[key],b[key]),0);
   near(d(a.arms[1].hand,b.arms[1].hand),0);
   near(d(a.legs[0].toe,b.legs[0].toe),0);
  }
  for(const aim of [aimA,aimB]){
   const swing=robotPose({...address,robot,aim});
   const final=at(1,aim);
   for(const key of ['hip','grip','shaftTip'])near(d(final[key],swing[key]),0);
  }
  const bagMesh=aim=>{
   const points=[];
   drawRobot([],{...address,robot,aim,phase:'plan'},{triSurface:(_,c,f,ps)=>{
    if(c[0]===.080&&c[1]===.144&&c[2]===.209&&f==='rubber')points.push(ps);
   }});
   return points;
  };
  const stationary=bagMesh(aimA);
  assert.ok(stationary.length>20);
  assert.deepEqual(bagMesh(aimB),stationary);
 }
});

test('a green presentation hides the bag but retains the putter, and never starts a caddie reach',()=>{
 const selectedClub=starterClubs.find(c=>c.kind==='putter');
 const putting={...address,robot:pin.map((v,i)=>i===1?v-2:v),aim:pin,selectedClub,swingClub:'putt'};
 const withBag=robotPose({...putting,phase:'plan'});
 const noBag=robotPose({...putting,phase:'plan',hideBag:true,pickupProgress:.47});
 assert.equal(withBag.showClub,false);
 assert.equal(noBag.showClub,true);
 assert.equal(noBag.heldSlot,-1);
 assert.equal(noBag.pickup,undefined);
 const reference=robotPose({...putting,swingProgress:SWING_IMPACT});
 const strike={...putting,swingProgress:SWING_IMPACT,hideBag:true,pickupProgress:.47};
 const actual=robotPose(strike);
 near(d(reference.clubHead,actual.clubHead),0);
 for(const [i,arm] of actual.arms.entries())near(d(arm.hand,reference.arms[i].hand),0);
 const count=state=>{
  let fabric=0;
  const project=clubCoordinates(actual),strikingMesh=[];
  drawRobot([],state,{triSurface:(_,rgb,finish,ps)=>{
    if(rgb[0]===.080&&rgb[1]===.144&&rgb[2]===.209&&finish==='rubber')fabric++;
    if(finish!=='metal')return;
    const local=ps.map(project);
    if(local.every(q=>Math.hypot(...q)<.124))strikingMesh.push(local);
  }});
  return {fabric,strikingMesh};
 };
 assert.ok(count({...strike,hideBag:false,pickupProgress:null}).fabric>20);
 const visible=count(strike);
 assert.equal(visible.fabric,0);
 assertSolidStrike(visible.strikingMesh);
});

test('renderer can cache only the parked bag while the held club follows the robot',()=>{
 const read=(state,separate)=>{
  const all=[],parked=[];
  const opts={triSurface:(dst,c,finish,ps,ns)=>dst.push(JSON.stringify([c,finish,ps,ns]))};
  if(separate)opts.bagDraw=(slot,draw)=>{assert(Number.isInteger(slot));draw(parked);};
  drawRobot(all,state,opts);
  return {all,parked};
 };
 const positions=[0,.47,.65,1];
 let previous;
 for(const t of positions){
  const state={...address,pickupProgress:t};
  const combined=read(state,false),split=read(state,true);
  assert.deepEqual(combined.all.sort(),split.all.concat(split.parked).sort());
  if(t===.65)assert.deepEqual(split.parked,previous);
  previous=split.parked;
 }
});

test('allocation-light mesh emission preserves the same material, points and normals',()=>{
 const scene={...address,pickupProgress:.56};
 const draw=fast=>{
   const data=[];
   const cb={triSurface:(dst,c,finish,ps,ns)=>dst.push(JSON.stringify([c,finish,ps,ns]))};
   if(fast)cb.triSmooth=(dst,c,finish,a,b,d,n,m,o)=>cb.triSurface(dst,c,finish,[a,b,d],[n,m,o]);
   drawRobot(data,scene,cb);return data;
 };
 assert.deepEqual(draw(true),draw(false));
});
