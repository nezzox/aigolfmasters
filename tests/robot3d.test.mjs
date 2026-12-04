import {bagSlots,starterClubs,shopClubs} from '../equipment.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,drawRobot,SWING_IMPACT} from '../robot3d.mjs';
import {fixedRobotModels,faceNames,robotFaceModel,screenFace} from '../robot-face.mjs';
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
   near(len(p.arms[0].hand,p.arms[1].hand),.056);
   for(const a of p.arms){
    near(len(a.shoulder,a.elbow),.350);
    near(len(a.elbow,a.wrist),.346);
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
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
test('clubface stays orthogonal and turns without snapping through the whole swing',()=>{
 for(const swingClub of ['full','putt']){
  let prev;
  for(let i=0;i<=1200;i++){
   const p=robotPose({...scene,swingClub,swingProgress:i/1200});
   for(const u of [p.clubSide,p.clubUp,p.clubFace])near(len(u,[0,0,0]),1);
   near(dot(p.clubSide,p.clubFace),0);
   near(dot(p.clubSide,p.shaft),0);
   if(prev){
    assert.ok(len(prev.clubFace,p.clubFace)<.042,`clubface snapped at ${i/1200}`);
    assert.ok(len(prev.clubHead,p.clubHead)<.075,`clubhead jumped at ${i/1200}`);
   }
   prev=p;
  }
  const impact=robotPose({...scene,swingClub,swingProgress:SWING_IMPACT});
  assert.ok(dot(impact.clubFace,impact.f)>.998);
 }
});
test('right-handed stance is across the ball while takeaway and follow-through keep the shot direction',()=>{
 for(const aim of [[-20,110],[90,-4],[-25,-9]]){
  const at=(swingProgress,swingClub)=>robotPose({...scene,aim,swingProgress,swingClub});
  for(const swingClub of ['full','putt']){
   const address=at(0,swingClub),back=at(.49,swingClub),hit=at(SWING_IMPACT,swingClub),through=at(.86,swingClub);
   const fromBall=p=>[p[0]-scene.robot[0],0,p[2]-scene.robot[1]];
   const opposite=[-address.f[2],0,address.f[0]];
   for(const foot of address.legs)assert.ok(dot(fromBall(foot.toe),opposite)>.64);
   assert.ok(dot(fromBall(address.chest),opposite)>.55);
   assert.ok(dot(fromBall(back.grip),address.f)<dot(fromBall(address.grip),address.f)-.13);
   assert.ok(dot(fromBall(through.grip),address.f)>dot(fromBall(hit.grip),address.f)+.15);
   near(dot(fromBall(hit.clubHead),opposite),0);
   assert.ok(dot(hit.clubFace,address.f)>.998,'strike continues down the intended line');
   assert.ok(dot(address.arms[0].shoulder.map((v,i)=>v-address.arms[1].shoulder[i]),address.f)>.35);
  }
 }
});
test('preload shifts weight before takeaway and momentum settles after release',()=>{
 const at=t=>robotPose({...scene,swingProgress:t});
 const address=at(0),press=at(.057),takeaway=at(.22),wrap=at(.90),hold=at(1);
 assert.ok(dot(press.grip,address.f)>dot(address.grip,address.f)+.015);
 assert.ok(dot(takeaway.grip,address.f)<dot(press.grip,address.f)-.22);
 assert.ok(dot(press.hip,address.f)>dot(address.hip,address.f)+.02);
 assert.ok(len(wrap.grip,hold.grip)>.02);
 assert.ok(len(at(.999).grip,hold.grip)<.00015);
 assert.ok(len(at(.999).chest,hold.chest)<.00015);
});
test('strike does not reset body velocity or jerk hands and club across the ball',()=>{
 const dt=.00025, at=t=>robotPose({...scene,swingProgress:t});
 const diff=(a,b)=>a.map((v,i)=>v-b[i]);
 const accel=(a,b,c)=>diff(diff(c,b),diff(b,a)).map(v=>v/(dt*dt));
 for(const get of [p=>p.clubHead,p=>p.grip,p=>p.chest]){
  const ts=[-2,-1,0,1,2].map(n=>get(at(SWING_IMPACT+n*dt)));
  const left=accel(...ts.slice(0,3)),right=accel(...ts.slice(2));
  assert.ok(len(left,right)<Math.max(3,Math.hypot(...left)*.07));
 }
 let previous;
 for(let i=0;i<=1500;i++){
  const p=at(i/1500);
  if(previous)assert.ok(len(previous.clubFace,p.clubFace)<.040);
  p.arms.forEach((a,i)=>{
    near(dot(a.palm,p.handleAxis),0);
    near(dot(a.wrist.map((v,j)=>v-a.hand[j]),a.palm),.051);
    near(dot(a.wrist.map((v,j)=>v-a.hand[j]),p.handleAxis),i===0?-.037:-.028);
  });
  previous=p;
 }
});
test('impact follows a leading hip shift and a descending shaft release; address is behind ball',()=>{
 const address=robotPose(scene),top=robotPose({...scene,swingProgress:.48}),transition=robotPose({...scene,swingProgress:.57});
 const before=robotPose({...scene,swingProgress:SWING_IMPACT-.005}),impact=robotPose({...scene,swingProgress:SWING_IMPACT});
 assert.ok(dot(address.clubHead,impact.f)<dot(impact.clubHead,impact.f)-.065);
 assert.ok(top.hipYaw-transition.hipYaw>.32);
 assert.ok(top.chestYaw-transition.chestYaw<.18);
 assert.ok(transition.shaft[1]>.6 && before.shaft[1]<-.6);
 assert.ok(before.clubHead[1]>impact.clubHead[1]);
 assert.ok(impact.hipYaw<impact.chestYaw-.3);
});
test('rendered footing changes only ground contact, not physical impact',()=>{
 const state={...scene,swingProgress:SWING_IMPACT};
 const base=robotPose(state), rendered=robotPose({...state,groundHeight:(x,z)=>height(x,z)-.028});
 for(let i=0;i<2;i++)near(rendered.legs[i].toe[1],base.legs[i].toe[1]-.028);
 assert.deepEqual(rendered.clubHead,base.clubHead);
 const soles=[];
 drawRobot([],{...scene,groundHeight:(x,z)=>height(x,z)-.028},{
  triSurface:(unused,c,finish,ps)=>{
   if(finish==='rubber')for(const [x,y,z] of ps){
    const ground=height(x,z)-.028;
    if(y<ground+.025)soles.push(y-ground);
   }
  },
 });
 assert.ok(soles.length>30);
 assert.ok(Math.min(...soles)<.012);
});
test('studio pose stands at ease with no club mesh, without changing body cosmetics',()=>{
 const standing=robotPose({...scene,studio:true}),address=robotPose(scene);
 assert.ok(len(standing.arms[0].hand,standing.arms[1].hand)>.45);
 assert.ok(standing.chest[1]>address.chest[1] && standing.gaze[1]>0);
 let countStudio=0,countAddress=0;
 drawRobot([],{...scene,studio:true},{tri:()=>{countStudio++;}});
 drawRobot([],{...scene},{tri:()=>{countAddress++;}});
 assert.ok(countStudio<countAddress-300);
});
test('surface adapter receives geometry with smooth unit normals and distinct finishes',()=>{
 const finishes=new Set(),norm0=[0,0,0];let rounded=0,n=0;
 drawRobot([],{...scene,swingProgress:.71},{
  tri:()=>assert.fail('expected surface output'),
  triSurface:(unused,c,finish,ps,ns)=>{
   finishes.add(finish);n++;
   for(const u of ns)near(len(u,norm0),1);
   assert.ok([...c,...ps.flat()].every(Number.isFinite));
   if(['lacquer','ceramic'].includes(finish)&&len(ns[0],ns[1])>.05)rounded++;
  },
 });
 assert.ok(n<23500&&rounded>3000);
 assert.deepEqual(finishes,new Set(['lacquer','ceramic','rubber','metal','emissive']));
});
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
test('legacy shape choices share the canonical chassis and each of the four colors still applies',()=>{
 const canonical=scene.parts.map((p,i)=>({...p,model:fixedRobotModels[i]}));
 const mesh=(parts)=>{
  const geometry=[],colors=[];
  drawRobot([], {...scene,parts,studio:true},{triSurface:(unused,c,finish,ps)=>{if(finish!=='emissive'){geometry.push(...ps);colors.push(c);}}});
  return {geometry,colors};
 };
 const baseline=mesh(canonical);
 for(const id of [0,3,7,9,10,17,29,33,45,49]){
  const legacy=canonical.map(p=>({...p,model:id}));
  assert.deepEqual(mesh(legacy),baseline,'old chassis model slips through: '+id);
 }
 for(let i=0;i<4;i++){
  const custom=canonical.map((p,index)=>index===i?{...p,color:'#fd1cbd'}:p);
  const target=mesh(custom);
  assert.deepEqual(target.geometry,baseline.geometry);
  assert.notDeepEqual(target.colors,baseline.colors,'missing color input '+i);
 }
});
test('hands center on the rendered club shaft, not a second invisible axis',()=>{
 for(const swingClub of ['full','putt'])for(let i=0;i<=200;i++){
  const p=robotPose({...scene,swingClub,swingProgress:i/200});
  near(len(p.handleAxis,[0,0,0]),1);
  for(const a of p.arms){
   const delta=a.hand.map((v,j)=>v-p.grip[j]);
   near(Math.abs(dot(delta,p.handleAxis)),len(a.hand,p.grip));
   near(dot(a.palm,p.handleAxis),0);
  }
  const tip=p.shaftTip.map((v,j)=>v-p.grip[j]);
  near(dot(tip,p.handleAxis),len(p.grip,p.shaftTip));
 }
});
test('the lead left hand grips the butt side and the trail right pinky overlaps its index',()=>{
 const minus=(a,b)=>a.map((v,i)=>v-b[i]);
 for(const swingClub of ['full','putt'])for(let i=0;i<=200;i++){
  const p=robotPose({...scene,swingClub,swingProgress:i/200});
  const [left,right]=p.arms;
  const [r,l]=[right.glove,left.glove];
  const along=(a,b)=>dot(minus(a,b),p.handleAxis);
  const radius=v=>Math.hypot(...minus(v,p.grip).map((q,j)=>q-along(v,p.grip)*p.handleAxis[j]));
  if(i===0)assert.ok(dot(minus(left.shoulder,right.shoulder),p.f)>.35,'upper hand belongs to the target-side shoulder');
  assert.ok(along(right.hand,p.grip)>0&&along(left.hand,p.grip)<0);
  assert.ok(along(right.hand,left.hand)>.049&&along(right.hand,left.hand)<.06);
  assert.ok(dot(right.palm,left.palm)<-.79,'palms face each other');
  for(const a of p.arms){
   assert.ok(along(a.glove.thumb.at(-1),a.glove.thumb[0])>.06,'thumb lies down grip');
   assert.ok(along(a.wrist,a.hand)<-.025&&radius(a.wrist)>.048,'wrist enters diagonally from butt side');
   for(const [j,finger] of a.glove.fingers.entries()){
    if((swingClub==='full'&&a===right&&j===0)||(swingClub==='putt'&&a===left&&j===3))continue;
    assert.ok(radius(finger.at(-1))<.022,'fingers curl onto handle');
    assert.ok(along(finger.at(-1),finger[0])>.017,'finger wraps diagonally instead of forming a horizontal ring');
   }
  }
  assert.ok(len(l.thumb.at(-1),r.palmFrame[0])<.032,'left thumb nests in the lower right palm');
  const overlap=swingClub==='full'?r.fingers[0]:l.fingers[3],other=swingClub==='full'?l.fingers[3]:r.fingers[0];
  const link=Math.min(...overlap.slice(2).flatMap(a=>other.slice(1).map(b=>len(a,b))));
  assert.ok(link>.008&&link<.023,'overlapping fingers meet without coincident cores');
  assert.ok(radius(overlap.at(-1))>.029,'little finger or putting index overlays instead of grips the rubber');
 }
});
test('all five selectable faces are distinct and remain mounted to the screen',()=>{
 const faces=new Set();
 for(let mood=0;mood<faceNames.length;mood++){
  const id=robotFaceModel(mood);
  const fixture={...scene,parts:scene.parts.map((p,i)=>({...p,model:i===0?id:fixedRobotModels[i]})),swingProgress:.48};
  const head=[],chest=[],frames=[],normals=[],face=screenFace(id);
  drawRobot([],fixture,{triSurface:(unused,c,finish,ps,ns)=>{
   (finish!=='emissive'?frames:c===face.color?head:chest).push(...ps);
   if(c===face.color)normals.push(...ns);
  }});
  const pose=robotPose(fixture);
  const close=frames.filter(vertex=>len(vertex,pose.head)<.20||len(vertex,pose.chest)<.24);
  assert.ok(head.length>160,'screen contains eyes and mouth');
  assert.ok(chest.length>40,'chest indicator present');
  assert.ok(normals.every(n=>dot(n,pose.gaze)>.28),'screen faces the viewer: '+id);
  for(const [vertices,isFace] of [[head,true],[chest,false]]){
   const unique=new Map(vertices.map(point=>[point.map(x=>x.toFixed(5)).join(),point]));
   for(const vertex of unique.values()){
    if(isFace)assert.ok(len(vertex,pose.head)<.21,'screen stays within the helmet frame: '+id);
    else assert.ok(len(vertex,pose.chest)<.24,'status light belongs to chest mount');
    assert.ok(close.some(anchor=>len(vertex,anchor)<.024),'light has no adjacent mounting geometry: '+id);
   }
  }
  faces.add(JSON.stringify(head));
 }
 assert.equal(faces.size,faceNames.length);
});
test('factory armor is built from curved shells rather than broad flat plates',()=>{
  let counted=0, flat=0;
  const sleek={...scene,studio:true,parts:scene.parts.map((part,i)=>({...part,model:fixedRobotModels[i]}))};
  drawRobot([],sleek,{
   triSurface:(unused,c,finish,ps,ns)=>{
    if(!['ceramic','lacquer'].includes(finish)||Math.max(len(ps[0],ps[1]),len(ps[1],ps[2]),len(ps[2],ps[0]))<.04)return;
    counted++;
    if(ns.every(n=>len(n,ns[0])<.001))flat++;
   },
  });
  assert.ok(counted>=400,'almost no full-size shell triangles');
  assert.ok(flat/counted<.04,`still has ${flat} large flat armor triangles out of ${counted}`);
});

test('both idle forearms fold forward at the elbow in gameplay and studio',()=>{
 const minus=(a,b)=>a.map((v,i)=>v-b[i]);
 const unit=v=>v.map(q=>q/Math.hypot(...v));
 const club={name:'Driver',loft:10.5,carry:212,accuracy:.65};
 for(const props of [{studio:true},{phase:'plan',selectedClub:club},{pickupProgress:0,selectedClub:club}]){
  const p=robotPose({...scene,...props});
  for(const a of p.arms){
   const upper=minus(a.elbow,a.shoulder),fore=minus(a.wrist,a.elbow);
   assert(dot(fore,p.torsoFront)>.055,'wrist lies forward of elbow');
   assert(dot(fore,p.torsoFront)>dot(upper,p.torsoFront)+.08,'forearm folds forward, not back');
   assert(dot(unit(upper),unit(fore))>.66,'relaxed elbow is not sharply crooked');
   near(Math.hypot(...upper),.350);near(Math.hypot(...fore),.346);
  }
 }
});

test('both putting elbows flex forward throughout the stroke without changing wrist contact',()=>{
 const delta=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>a.map(v=>v/Math.hypot(...a));
 for(const aim of [[-20,110],[90,-4],[-25,-9]])for(let i=0;i<=300;i++){
  const p=robotPose({...scene,aim,swingClub:'putt',swingProgress:i/300});
  for(const a of p.arms){
   const fore=delta(a.wrist,a.elbow),upper=delta(a.elbow,a.shoulder);
   assert.ok(dot(fore,p.torsoFront)>.18,'the putter forearm runs forward instead of folding behind its elbow');
   assert.ok(dot(fore,p.torsoFront)>dot(upper,p.torsoFront)+.13);
   assert.ok(dot(unit(fore),unit(delta(a.glove.palmBase,a.wrist)))>.80);
  }
 }
});

test('the right elbow stays below its shoulder throughout shots with different shaft lengths',()=>{
 for(const swingAnimation of ['full','draw','hook','fade','slice','pitch','chip','lob','bunker','punch']){
  for(const slot of ['driver','wood-3','iron-7','wedge-pw','wedge-sw']){
   const selectedClub=starterClubs.find(c=>c.slot===slot);
   if(swingAnimation==='chip'&&selectedClub.carry>130)continue;
   if(['pitch','lob'].includes(swingAnimation)&&selectedClub.loft<24)continue;
   for(let i=0;i<=300;i++){
    const t=i/300,p=robotPose({...scene,swingAnimation,selectedClub,swingProgress:t});
    const right=p.arms[0];
    assert.ok(right.elbow[1]<right.shoulder[1]-.008,`${slot} ${swingAnimation}: right elbow lifts into the shoulder at ${t}`);
   }
   const impact=robotPose({...scene,swingAnimation,selectedClub,swingProgress:SWING_IMPACT});
   near(len(impact.clubHead,[scene.robot[0],height(...scene.robot)+.055,scene.robot[1]]),0);
  }
 }
});

test('full and specialty swings keep the trail elbow continuous through wrist release',()=>{
 const delta=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>a.map(v=>v/Math.hypot(...a));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const [kind,name,loft] of [['driver','Driver',10],['iron','7 Iron',31],['wedge','Sand Wedge',56]]){
  for(const swingAnimation of ['full','draw','hook','fade','slice','pitch','chip','lob','bunker','punch']){
   let previous=null;
   for(let i=0;i<=1000;i++){
    const t=i/1000,p=robotPose({...scene,swingAnimation,selectedClub:{kind,name,loft},swingProgress:t});
    const hinges=p.arms.map(a=>unit(cross(delta(a.elbow,a.shoulder),delta(a.wrist,a.elbow))));
    if(previous)for(let j=0;j<2;j++){
     assert.ok(len(p.arms[j].elbow,previous.elbows[j])<.025,`${kind} ${swingAnimation} elbow jumps at ${t}`);
     assert.ok(dot(hinges[j],previous.hinges[j])>.975,`${kind} ${swingAnimation} hinge reverses at ${t}`);
    }
    previous={elbows:p.arms.map(a=>a.elbow),hinges};
   }
  }
 }
});

test('the articulated back bends and unwinds between the pelvis and shoulder frames',()=>{
 const at=t=>robotPose({...scene,swingProgress:t});
 const address=at(0),back=at(.43),hit=at(SWING_IMPACT),through=at(.86);
 assert.equal(back.spine.length,6);
 assert.ok(dot(back.pelvisUp,through.pelvisUp)<.975,'pelvis tilt changes through the transfer');
 const twist=p=>dot(p.spine[0][1],p.spine.at(-1)[1]);
 assert.ok(twist(back)<.94&&twist(hit)<.94&&twist(address)>.98,'lumbar links carry the independent hip and shoulder turn');
 const line=(p,i)=>p.spine[0][0].map((x,j)=>x+(p.spine.at(-1)[0][j]-x)*i);
 assert.ok(len(back.spine[3][0],line(back,.61))>.043,'the lumbar curve is not a straight hip-to-chest tube');
 for(let i=0;i<=150;i++){
   const p=at(i/150);
   for(const [centre,x,y,z] of p.spine){
     assert(centre.every(Number.isFinite));
     for(const axis of [x,y,z])near(len(axis,[0,0,0]),1);
     near(dot(x,y),0);near(dot(x,z),0);near(dot(y,z),0);
   }
 }
});

test('pickup finds the same divider for stock and purchased clubs, holding the shaft before sliding free',()=>{
 const delta=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const anchors=new Set();
 for(const [index,slot] of bagSlots.entries()){
   const [stock,custom]=[starterClubs.find(c=>c.slot===slot),shopClubs.find(c=>c.slot===slot)];
   const pose=(selectedClub,pickupProgress)=>robotPose({...scene,selectedClub,pickupProgress,phase:'swing',swingClub:slot==='putter'?'putt':'full'});
   const grab=pose(stock,.47);
   anchors.add(grab.pickup.opening.map(x=>x.toFixed(5)).join(':'));
   for(const c of [stock,custom]){
     const before=pose(c,.469),hold=pose(c,.47),lift=pose(c,.61),free=pose(c,.651);
     assert.equal(before.showClub,false);assert.equal(before.heldSlot,-1);
     assert.equal(hold.showClub,true);assert.equal(hold.heldSlot,index);
     assert.equal(hold.pickup.slot,index);assert.deepEqual(hold.pickup.opening,grab.pickup.opening);
     near(len(hold.arms[1].hand,hold.pickup.grab),0);
     assert.ok(hold.pickup.grab[1]-hold.pickup.opening[1]>.06);
     near(Math.hypot(...cross(delta(hold.pickup.opening,hold.grip),hold.handleAxis)),0);
     near(Math.hypot(...cross(delta(lift.grip,hold.grip),hold.handleAxis)),0);
     assert.ok(free.grip[1]-free.handleAxis[1]*.126>free.pickup.opening[1]+.06);
   }
 }
 assert.equal(anchors.size,bagSlots.length,'every divider opening is unique');
});

test('shot planning relaxes both empty hands and sways without sliding the feet',()=>{
 const state={...scene,phase:'plan',selectedClub:starterClubs[0],planningIdle:true};
 const base=robotPose({...state,idleTime:0});
 let chestTravel=0,handTravel=0,heelLift=0;
 for(let i=0;i<320;i++){
  const p=robotPose({...state,idleTime:i/20});
  assert.equal(p.showClub,false);
  assert.equal(p.heldSlot,-1);
  assert.equal(p.relaxedHands,true);
  assert.ok(p.arms.every(a=>a.glove===null&&a.hand[1]<a.shoulder[1]-.35));
  assert.deepEqual(p.legs.map(l=>l.toe),base.legs.map(l=>l.toe));
  chestTravel=Math.max(chestTravel,len(p.chest,base.chest));
  handTravel=Math.max(handTravel,len(p.arms[0].hand,base.arms[0].hand));
  heelLift=Math.max(heelLift,p.legs[0].heel[1]-base.legs[0].heel[1]);
 }
 assert.ok(chestTravel>.10&&handTravel>.17&&heelLift>.030);
 assert.deepEqual(robotPose({...state,aim:[27,-7],idleTime:0}),base);
 assert.deepEqual(robotPose({...state,idleTime:32}),base);
 assert.ok(len(robotPose({...state,idleTime:31.999}).chest,base.chest)<.001);
});

test('sway never overrides the caddie pickup, swing/putt replay or workshop',()=>{
 const state={...scene,planningIdle:true,idleTime:.95,selectedClub:starterClubs[0]};
 for(const overrides of [
  {phase:'plan',pickupProgress:.55},{phase:'swing',pickupProgress:0},
  {phase:'swing',swingProgress:SWING_IMPACT},{phase:'swing',swingProgress:SWING_IMPACT,swingClub:'putt'},
  {phase:'flight',swingProgress:.85},{phase:'plan',studio:true},
 ]){
  assert.deepEqual(robotPose({...state,...overrides}),robotPose({...state,...overrides,planningIdle:false}));
 }
 const green=robotPose({...state,phase:'plan',hideBag:true,swingClub:'putt'});
 assert.equal(green.showClub,false);
 assert.equal(green.relaxedHands,true);
});

test('the portrait face and slim shell read as one humanoid in the workshop',()=>{
 const state={...scene,studio:true,parts:scene.parts.map(part=>({...part,color:'#ecf0f3'}))};
 const pose=robotPose(state),headLocal=point=>point.map((v,i)=>v-pose.head[i]);
 const glass=[],paint=[],dark=[];
 drawRobot([],state,{triSurface:(unused,c,finish,ps)=>{
  if(finish==='lacquer'&&c.every(v=>v<.04)&&ps.every(p=>len(p,pose.head)<.20))glass.push(...ps);
  if(finish==='ceramic'&&c.every(v=>v>.78))paint.push(...ps);
  if(finish==='ceramic'&&c.every(v=>v<.30)&&ps.every(p=>len(p,pose.hip)<.19))dark.push(...ps);
 }});
 const dimensions=(samples,axis)=>{
   const values=samples.map(p=>dot(headLocal(p),axis));
   return Math.max(...values)-Math.min(...values);
 };
 assert.ok(glass.length>700&&dark.length>230);
 const h=dimensions(glass,pose.headUp),w=dimensions(glass,pose.headSide);
 assert.ok(h>.210&&w<.165&&h/w>1.45,'the display is a tall single cowl, not a wide helmet');
 for(const p of [pose.neck,...pose.legs.map(l=>l.ankle)]){
   assert.ok(paint.some(v=>len(v,p)<.068),'the painted shell reaches from neck and ankles into their joints');
 }
});
