import {height,surface,tee,pin} from './course.mjs';
import {PHYSICAL_BALL_RADIUS} from './golf.mjs';
import {bagSlots,starterClubs,clubBrands} from './equipment.mjs';
import {screenFace,robotFaceModel,robotFaceMood} from './robot-face.mjs';

export const SWING_IMPACT=.67;
export const CLUB_PICKUP_MS=2800;
export const SWING_SIDE=1; // Right-handed golfer stands on the left of the ball in the map-aligned view.
const EPS=1e-7;
const up=[0,1,0];
const upperArm=.307,forearm=.279;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// These are all three-component world vectors. Avoid allocating a
// callback and walking an array for each mesh vertex each animation tick.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const length=a=>Math.hypot(a[0],a[1],a[2]);
const unit=(a,fallback=up)=>{const d=length(a);return d>EPS?mul(a,1/d):fallback;};
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sat=x=>Math.max(0,Math.min(1,x));
const turn=x=>[Math.sin(x),0,Math.cos(x)];

// Keyframes in the stance frame (x towards the ball, z along the target line).
// Wrist directions are keyed independently of the grip: the shaft continues
// to set while the player's center has already started back towards the pin.
const full=[
 [0,[-.464,.940,-.087],[.464,-.883,.011],-.025],
 [.057,[-.468,.934,-.066],[.465,-.873,-.027],-.039],
 [.127,[-.471,.939,-.142],[.455,-.877,-.128],-.11],
 [.241,[-.480,1.023,-.356],[.36,-.63,-.69],-.39],
 [.345,[-.567,1.310,-.510],[.03,.04,-1],-.75],
 [.418,[-.681,1.520,-.500],[-.28,.84,-.39],-.90],
 [.485,[-.782,1.653,-.401],[-.49,.53,.67],-1.07],
 [.518,[-.796,1.665,-.391],[-.55,.47,.70],-1.10],
 [.560,[-.750,1.561,-.464],[-.54,.75,.39],-1.05],
 [.587,[-.693,1.440,-.475],[-.29,.89,-.35],-.94],
 [.620,[-.552,1.236,-.408],[.19,.33,-.92],-.76],
 [.645,[-.484,1.023,-.236],[.43,-.46,-.73],-.32],
 [SWING_IMPACT,[-.492,.916,.023],[.492,-.861,-.023],0],
 [.708,[-.420,1.044,.250],[.45,-.58,.65],.48],
 [.761,[-.540,1.382,.484],[.30,.50,.81],.88],
 [.822,[-.747,1.649,.507],[-.13,.91,.40],1.29],
 [.890,[-.904,1.651,.363],[-.65,.68,-.31],1.82],
 [.952,[-.931,1.595,.291],[-.79,.44,-.48],2.04],
 [1,[-.927,1.576,.289],[-.76,.41,-.49],2.00]
];
const putt=[
 [0,[-.463,.864,-.043],[.463,-.809,-.016],0],
 [.18,[-.470,.866,-.071],[.465,-.807,-.074],-.013],
 [.46,[-.468,.871,-.210],[.466,-.781,-.245],-.040],
 [.52,[-.466,.871,-.224],[.465,-.778,-.263],-.041],
 [SWING_IMPACT,[-.460,.852,-.035],[.460,-.797,.035],0],
 [.87,[-.461,.881,.203],[.460,-.754,.306],.027],
 [1,[-.465,.890,.217],[.460,-.744,.326],.034]
];
const hipKeys=[
 [0,.015,0,0],[.067,-.022,.026,-.008],[.161,.118,-.029,-.011],[.28,.262,-.070,-.025],
 [.47,.554,-.094,-.048],[.515,.455,-.057,-.050],[.571,.135,.021,-.040],[.617,-.246,.092,-.008],
 [.67,-.593,.145,.024],[.768,-.997,.191,.047],[.89,-1.216,.201,.062],[1,-1.156,.194,.054]
];
const chestKeys=[
 [0,.012,0,0],[.078,.049,-.007,-.014],[.28,.448,-.049,-.014],
 [.475,1.12,-.120,-.026],[.523,1.18,-.116,-.024],[.576,.98,-.096,-.015],
 [.625,.52,-.048,-.017],[.67,-.13,.050,-.012],[.751,-.89,.138,.047],
 [.86,-1.55,.157,.109],[.936,-1.646,.174,.133],[1,-1.594,.168,.126]
];

// A velocity-clamped cubic fits the poses with continuous acceleration. It
// does not brake x, y and z independently each time a joint changes direction.
function motionCurve(keys,values){
 const times=keys.map(k=>k[0]), rows=keys.map(values),n=rows.length,last=n-1;
 const dt=times.slice(1).map((t,i)=>t-times[i]);
 const second=rows[0].map((_,axis)=>{
   const diag=Array(n), rhs=Array(n);
   for(let i=0;i<n;i++){
     const a=dt[i-1]??0,b=dt[i]??0;
     const previous=a?(rows[i][axis]-rows[i-1][axis])/a:0;
     const next=b?(rows[i+1][axis]-rows[i][axis])/b:0;
     const w=i?a/diag[i-1]:0;
     diag[i]=2*(a+b)-w*a;
     rhs[i]=6*(next-previous)-(i?w*rhs[i-1]:0);
   }
   const out=Array(n);
   for(let i=last;i>=0;i--)out[i]=(rhs[i]-(i<last?dt[i]*out[i+1]:0))/diag[i];
   return out;
 });
 return t=>{
   if(t<=0)return rows[0];
   if(t>=1)return rows[last];
   let i=0;
   while(i<last-1&&t>times[i+1])i++;
   const b=sat((t-times[i])/dt[i]),a=1-b,weight=dt[i]**2/6;
   return rows[i].map((v,j)=>a*v+b*rows[i+1][j]+weight*((a*a*a-a)*second[j][i]+(b*b*b-b)*second[j][i+1]));
 };
}
const smooth=(a,b,t)=>{
 const x=sat((t-a)/(b-a));
 return x*x*x*(x*(x*6-15)+10);
};
const hips=motionCurve(hipKeys,k=>k.slice(1)),chestMotion=motionCurve(chestKeys,k=>k.slice(1));
const balance=motionCurve([
 // Pelvis depth, chest depth, shaft-side shoulder tilt, head counter-rotation.
 [0,0,0,.018,0],[.073,.016,.006,.035,.004],[.241,-.012,-.018,-.13,.027],
 [.475,-.020,-.022,-.237,.061],[.542,-.012,-.007,-.191,.062],[.610,.017,.007,-.041,.033],
 [.67,.037,.014,.142,.006],[.752,.018,-.041,.198,.001],[.84,-.016,-.140,.092,-.008],
 [.923,-.030,-.203,-.038,-.014],[1,-.016,-.186,-.017,-.008]
],k=>k.slice(1));
function joint(a,b,hint,l1,l2){
 const delta=sub(b,a),line=unit(delta,[1,0,0]),reach=length(delta);
 // Actual geometric two-bone solution. The tiny resilience allowance at
 // full extension keeps the elbow stable on very steep or uneven ground.
 const extension=Math.max(1,(reach+.001)/(l1+l2));
 l1*=extension;l2*=extension;
 const d=Math.max(reach,Math.abs(l1-l2)+.001);
 const along=(l1*l1-l2*l2+d*d)/(2*d);
 const h=Math.sqrt(Math.max(0,l1*l1-along*along));
 const pole=unit(sub(hint,mul(line,dot(hint,line))),[0,0,1]);
 return add(add(a,mul(line,along)),mul(pole,h));
}
function reject(v,normal){return sub(v,mul(normal,dot(v,normal)));}
function twist(v,axis,a){
 const c=Math.cos(a);
 return add(add(mul(v,c),mul(cross(axis,v),Math.sin(a))),mul(axis,dot(axis,v)*(1-c)));
}

// Parallel-transport the face around the actual swing path. Reconstructing it
// directly from aim crosses a singularity when the shaft lines up with aim.

function transport(side,a,b){
 const axis=cross(a,b), turning=length(axis);
 return turning<EPS?side:twist(side,mul(axis,1/turning),Math.atan2(turning,dot(a,b)));
}
function clubTrack(keys){
 const impact=keys.find(k=>k[0]===SWING_IMPACT)[2],count=200,mid=Math.round(SWING_IMPACT*count);
 const points=motionCurve(keys,k=>[...k[1],...k[2],k[3]]);
 const shaftAt=t=>unit(points(t).slice(3,6),[0,-1,0]);
 const shafts=Array.from({length:count+1},(_,i)=>shaftAt(i/count));
 const sides=Array(count+1);
 sides[mid]=unit(cross(mul(shafts[mid],-1),[0,0,1]),[1,0,0]);
 for(const step of [-1,1]){
   for(let i=mid+step;i>=0&&i<=count;i+=step)sides[i]=transport(sides[i-step],shafts[i-step],shafts[i]);
 }
 return {impact,count,shafts,sides,points};
}
const driverTrack=clubTrack(full),putterTrack=clubTrack(putt);

// Coaching reference: a right-handed draw works inside-to-out with a closing
// face; a fade works across the line and holds the face open. See
// https://www.titleist.com/videos/instruction/draw-ingredients
// https://www.titleist.com/videos/instruction/fade-ingredients
// https://www.titleist.com/videos/instruction/higher-softer-pitch-shots
// Curves alter the approach/release path, never the impact point or clock.
export function swingAnimation({from,target,club,curve=0,spin=0}){
 if(!club?.loft)return 'putt';
 if(surface(...from)==='sand')return 'bunker';
 if(curve>=36)return 'slice';
 if(curve<=-36)return 'hook';
 if(curve>=10)return 'fade';
 if(curve<=-10)return 'draw';
 const distance=Math.hypot(target[0]-from[0],target[1]-from[1]);
 if(distance<18&&club.carry<=130)return 'chip';
 if(distance<56&&club.loft>=24)return spin>=45?'lob':'pitch';
 if(spin<=-65&&distance<125)return 'punch';
 return 'full';
}
const compactClubPlane=motionCurve([
 [0,0],[.12,.13],[.24,.51],[.35,1.08],[.48,1.76],[.53,1.77],
 [.60,.96],[.67,0],[.74,-.62],[.82,-1.23],[.91,-1.72],[1,-1.70],
],k=>[k[1]]);
const shapedTracks=Object.fromEntries(Object.entries({
 draw:[-.09,.07,.07],hook:[-.16,.11,.14],
 fade:[.10,-.05,-.10],slice:[.17,-.09,-.18],
 pitch:[0,.015,0,.61,.69],chip:[0,0,0,.30,.40],
 lob:[0,.125,.11,.77,.89],bunker:[.065,.105,-.105,.77,.90],
 punch:[-.025,-.18,-.21,.68,.59]
}).map(([name,[across,lift,roll,back=1,exit=1]])=>[name,clubTrack(full.map(([t,g,d,r])=>{
 if(t===SWING_IMPACT||t===0)return [t,g,d,r];
 const pre=t<SWING_IMPACT,anchor=pre?full[0]:full.find(k=>k[0]===SWING_IMPACT);
 const held=pre?back:exit,phase=pre?Math.sin(Math.PI*t/SWING_IMPACT):smooth(SWING_IMPACT,.84,t);
 // Preserve tangent direction through impact with a signed, small lateral path.
 const crossPath=across*(pre?phase*.85:(t-SWING_IMPACT)*2.65);
 const grip=add(lerp(anchor[1],g,held),[crossPath,lift*phase,0]);
 const from=unit(anchor[2],[0,-1,0]),to=unit(d,from);
 const compass=compactClubPlane(t)[0]*held;
 const direction=held===1?to:twist(from,unit([1,.12*phase,-.22*phase]),compass);
 return [t,grip,twist(direction,[0,0,1],-crossPath*.85),r*held+roll*phase];
}))]));
function clubKind(club,swingClub='full'){
 if(!club)return swingClub==='putt'?'putter':'driver';
 if(!club.loft)return 'putter';
 if(club.kind)return club.kind;
 return /driver/i.test(club.name)?'driver':/wood|hybrid/i.test(club.name)?'wood':/wedge/i.test(club.name)?'wedge':'iron';
}
function clubLength(club,defaultLength){
 const kind=clubKind(club);
 if(kind==='driver'||!club)return defaultLength;
 if(kind==='putter')return .918;
 if(kind==='wood'||kind==='fairway-wood'||kind==='hybrid')return .96;
 return kind==='wedge'?.866:.912;
}

// Solve once from the planted stance and the rendered ball, not from the
// moving ball or robot joints. This is purely a presentation adjustment.
export function fitSwingClub(state){
 const {robot,aim,groundHeight=height,ballCentreY,selectedClub}=state;
 if(!selectedClub||!Number.isFinite(ballCentreY))return null;
 const isPutt=state.swingClub==='putt';
 const baseline=authoredPose({...state,swingFit:null,swingProgress:SWING_IMPACT},null,true);
 const physicalY=height(...robot),mirror=stanceMirror(state);
 const ground=mirror?mirror.ground(groundHeight):groundHeight;
 const f=unit([aim[0]-robot[0],0,aim[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const supportAt=step=>{
  const planted=[];
  for(const sign of [1,-1]){
   const toe=add([robot[0],0,robot[1]],add(mul(xAxis,-.674+step),mul(f,(isPutt?.206:.266)*sign)));
   const flare=sign*(isPutt?.065:sign===1?.193:.094);
   const heel=add(toe,add(mul(xAxis,-.229*Math.cos(flare)),mul(f,-.229*Math.sin(flare))));
   planted.push(ground(toe[0],toe[2]),ground(heel[0],heel[2]));
  }
  return planted.every(Number.isFinite)?planted.reduce((a,b)=>a+b)/planted.length:physicalY;
 };
 const kind=clubKind(selectedClub,state.swingClub);
 const loft=(clubHeadShapes[kind]??clubHeadShapes.iron)[7];
 const faceNormal=unit(add(baseline.bladeF,mul(baseline.bladeUp,-loft)));
 const tangent=sub([robot[0],ballCentreY,robot[1]],mul(faceNormal,PHYSICAL_BALL_RADIUS));
 const faceCenter=add(add(baseline.clubHead,mul(up,physicalY)),mul(baseline.bladeF,CLUB_FACE_OFFSET));
 const headShift=sub(tangent,faceCenter);
 // Correct a few centimetres of reach with the shaft. Travel beyond that
 // is absorbed by the body and planted-leg IK, never by stretching mid-swing.
 const risePerMetre=Math.max(.5,-baseline.shaft[1]);
 const requested=(supportAt(0)-physicalY-headShift[1])/risePerMetre;
 const stanceStep=.115*smooth(.06,.23,Math.abs(requested));
 const goal=supportAt(stanceStep)-physicalY;
 const raw=(goal-headShift[1])/risePerMetre;
 const shaftAdjustment=Math.max(-.045,Math.min(.045,raw));
 const gripLift=headShift[1]+risePerMetre*shaftAdjustment;
 // Keep the shoulders over the new grip. On a bank the difference to
 // foot level comes from the knees, rather than overextending the arms.
 const bodyLift=Math.max(-.17,Math.min(.17,gripLift+Math.max(-.028,Math.min(.018,goal-gripLift))));
 return {headShift,bodyLift,shaftAdjustment,stanceStep};
}
const CLUB_FACE_OFFSET=.005-.027;

// The club axis runs butt-to-head. The lead shoulder (positive swing
// side) is the left arm in the map-aligned view and holds the butt side.
// Keep each wrist entering from its own side instead of crossing arms.
const LEFT_GRIP=-.039,RIGHT_GRIP=.017;
const handStation=side=>side>0?LEFT_GRIP:RIGHT_GRIP;
const wristRoll=(side,putt)=>side>0?(putt?1.45:1.15):(putt?-1.57:-1.36);
function golfGlove(sign,isPutt,hand,axis,palm,face,{solo=0}={}){
 const lead=sign>0,across=unit(cross(palm,axis),face);
 const point=(x,y,r)=>add(hand,add(mul(across,x),add(mul(axis,y),mul(palm,r))));
 const diameter=1-.32*solo;
 const curl=(a,y,r)=>point(sign*Math.sin(a)*r*diameter,y,Math.cos(a)*r*diameter);
 // Both palms lie diagonally across the cap-to-head axis. Their main
 // knuckle rows are part of the shell, not separate clamps sliding down it.
 const palmY=unit(add(axis,mul(across,lead?.62:-.54)));
 const palmX=unit(cross(palm,palmY),across);
 const wrist=point(lead?-.012:.014,lead?-.037:-.028,.051-.009*solo);
 const heel=point(lead?-.008:.010,lead?-.035:-.029,.039-.008*solo);
 const palmBase=point(lead?-.004:.007,lead?-.016:-.014,.033-.008*solo);
 const palmCenter=point(lead?.004:-.005,-.004,.028-.007*solo);
 // The shaft's exposed rail is on the thumbs' side at address. Wrap
 // the other digits behind the handle without moving either wrist.
 // The one-handed bag pickup still grips the thinner shaft conventionally.
 const wrap=a=>a*(2*solo-1);
 const knuckles=curl(.47,-.004,.033);
 const basic=(i)=>{const y=-.029+i*.017;
   const tipRadius=i===3?.021:.020;
   return [
     curl(wrap(.21),y-.003,.035),
     curl(wrap(.77),y+.006,.032),
     curl(wrap(1.40),y+.016,.025),
     curl(wrap(2.07),y+.024,.022),
     curl(wrap(i===0?2.54:i===3?2.67:2.79),y+.027,tipRadius),
   ];
 };
 const fingers=Array.from({length:4},(_,i)=>basic(i));
 // The overlap seats on the back of the other hand, leaving the two
 // thumbs staggered along the exposed rail.
 const join=lead===isPutt,peerSign=-sign;
 if(join&&solo<.99){
   const peerPalm=twist(palm,axis,wristRoll(peerSign,isPutt)-wristRoll(sign,isPutt));
   const peerAcross=unit(cross(peerPalm,axis),face);
   const otherHand=add(hand,mul(axis,handStation(peerSign)-handStation(sign)));
   const peerStation=lead?-.029:.022;
   const peerAngle=wrap(lead?1.40:1.17);
   const seat=add(otherHand,add(mul(axis,peerStation+(lead?.018:.012)),add(
     mul(peerPalm,Math.cos(peerAngle)*.042),mul(peerAcross,peerSign*Math.sin(peerAngle)*.042))));
   const i=lead?3:0,base=fingers[i],hold=[
     base[0],base[1],lerp(base[1],seat,.57),
     lerp(base[1],seat,.83),seat,
   ];
   fingers[i]=base.map((p,j)=>lerp(hold[j],p,solo));
 }
 const thumbRail=lead?(isPutt?1.43:.86):1.66;
 const thumbAngles=lead?[.08,.38,.68,.87,1]:[.08,.43,.73,.92,1];
 const thumbSteps=lead?[
   [-.10,-.024,.036],[-.66,-.004,.033],[-1.25,.017,.024],
   [-1.96,.040,.021],[isPutt?-2.49:-2.69,.060,.0205],
 ]:[
   [-.13,-.022,.035],[-.72,-.009,.030],[-1.21,.012,.024],
   [-1.28,.032,.021],[-1.13,.052,.020],
 ];
 const thumb=thumbSteps.map(([a,y,r],j)=>curl(thumbRail*thumbAngles[j]*(1-solo)+a*solo,y,r));
 return {wrist,heel,palmBase,palmFrame:[palmCenter,palmX,palmY,palm],knuckles,fingers,thumb};
}


// The authored arc stands on the old side of the ball. Reflect the render
// around the vertical shot plane, not the aim, club travel or ball physics.
function stanceMirror({robot,aim,studio}){
 if(studio||SWING_SIDE===1)return null;
 const dx=aim[0]-robot[0],dz=aim[1]-robot[1],d=Math.hypot(dx,dz);
 const nx=d>EPS?dz/d:1,nz=d>EPS?-dx/d:0;
 const a=1-2*nx*nx,b=-2*nx*nz,c=1-2*nz*nz;
 const [ox,oz]=robot;
 const point=([x,y,z])=>[ox+a*(x-ox)+b*(z-oz),y,oz+b*(x-ox)+c*(z-oz)];
 const vector=([x,y,z])=>[a*x+b*z,y,b*x+c*z];
 const ground=fn=>(x,z)=>fn(ox+a*(x-ox)+b*(z-oz),oz+b*(x-ox)+c*(z-oz));
 return {point,vector,ground};
}
// The caddie parks relative to the hole and ball lie, not the movable shot target.
const BAG_X=-.84,BAG_Z=-1.88;
const CADDIE_OFFSET=.36;
const BAG_RIM=.900,BAG_SLOT_PITCH=.056,CLUB_BUTT=.094;
const clubButt=(grip,axis)=>sub(grip,mul(axis,CLUB_BUTT));
const pickupTravel=t=>smooth(.015,.38,t)*(1-smooth(.65,.956,t));
export function bagFacing(robot){
 const [x,,z]=unit([pin[0]-tee[0],0,pin[1]-tee[1]],[0,0,1]);
 return [robot[0]+x,robot[1]+z];
}
function bagBasis({robot,groundHeight=height},mirror){
 const facing=bagFacing(robot);
 const f=unit([facing[0]-robot[0],0,facing[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const shifted=add([robot[0],0,robot[1]],add(mul(xAxis,BAG_X),mul(f,BAG_Z)));
 const origin=mirror?mirror.point(shifted):shifted;
 shifted[1]=groundHeight(origin[0],origin[2]);
 return [shifted,xAxis,up,f];
}
export function bagCameraFocus(robot,pickupProgress){
 const state={robot,aim:bagFacing(robot)},mirror=stanceMirror(state),[c]=bagBasis(state,mirror);
 const bag=mirror?mirror.point(c):c;
 // Center on a point between the golfer and caddy while it is being used.
 const weight=.52*smooth(0,.35,pickupProgress)*(1-smooth(.70,1,pickupProgress));
 return [robot[0]+(bag[0]-robot[0])*weight,robot[1]+(bag[2]-robot[1])*weight];
}
// Numbering is supplied in the equipment catalog. Older multiplayer replays
// without a catalog still map the original five club names to their slots.
const starterSlots=bagSlots.map(slot=>starterClubs.find(club=>club.slot===slot));
const brandPaint=Object.fromEntries(clubBrands.map(b=>[b.id,b.color]));
function bagSlot(club){
 return Math.max(0,bagSlots.indexOf(club?.slot??starterClubs.find(c=>c.name===club?.name)?.slot));
}
// Dividers act as each shaft's fulcrum. Heads fan towards the edges,
// while the slope brings the lowest portion back toward the bag centre.
const fanBias=[
 [-.016,-.024],[-.021,-.021],[-.013,-.024],[-.009,-.018],
 [-.030,-.018],[-.025,-.006],[-.016,-.013],[-.009,-.011],
 [-.034,-.010],[-.030,-.005],[-.017,-.009],[-.010,-.002],
 [-.030,.002],[-.027,.001],
];
const crownHeight=[1.265,1.171,1.241,1.173,1.142,1.219,1.128,1.200,1.243,1.124,1.210,1.140,1.177,1.239];
const headYaw=[-.45,-.66,.57,.53,-.42,-.33,.24,.31,-.34,-.81,.61,.27,-.63,.88];
const clubSocket=(side,bladeUp,bladeF)=>add(mul(side,-.044),add(mul(bladeUp,.023),mul(bladeF,-.048)));
function storedClub([origin,x,_,z],index,profile){
 const col=index%4,row=Math.floor(index/4);
 const u=(col-1.5)*BAG_SLOT_PITCH,v=(row-1.5)*BAG_SLOT_PITCH;
 const opening=add(origin,add(mul(up,BAG_RIM),add(mul(x,u),mul(z,v))));
 const [fanX,fanZ]=fanBias[index];
 const shaft=unit(add(up,add(mul(x,u*.30+fanX-.024),mul(z,v*.31+fanZ-.019))));
 const reach=clubLength(profile,.998);
 const crown=Math.max(crownHeight[index],.052+(reach+CLUB_BUTT)*shaft[1]);
 const shaftTip=add(opening,mul(shaft,(crown-BAG_RIM)/shaft[1]));
 const grip=sub(shaftTip,mul(shaft,reach));
 const outward=unit(add(mul(x,u),mul(z,v)),x);
 const side=unit(reject(twist(outward,up,headYaw[index]),shaft),x),bladeUp=mul(shaft,-1),bladeF=unit(cross(side,bladeUp),z);
 return {opening,grip,shaftTip,handleAxis:shaft,clubHead:sub(shaftTip,clubSocket(side,bladeUp,bladeF)),clubSide:side,bladeUp,bladeF};
}
const pickupGripAt=.47;
// Keep tracking the same turn direction, but let the visor look down
// without cranking the neck into a near-horizontal head position.
function relaxedHeadPitch(gaze){
 const h=Math.hypot(gaze[0],gaze[2]);
 const down=Math.atan2(-gaze[1],h),onset=34*Math.PI/180,range=14*Math.PI/180;
 if(down<=onset||h<1e-8)return gaze;
 const pitch=onset+range*Math.tanh((down-onset)/range),scale=Math.cos(pitch)/h;
 return [gaze[0]*scale,-Math.sin(pitch),gaze[2]*scale];
}
function pickupPose(state,p,mirror){
 const {robot,selectedClub,pickupProgress,phase,studio,hideBag,groundHeight=height}=state;
 p.showClub=!studio;p.heldSlot=p.showClub&&selectedClub&&!hideBag?bagSlot(selectedClub):-1;
 // On the green the putter is already in hand. A stale pickup progress
 // must not send the player toward a bag that isn't being presented.
 if(studio||hideBag||!selectedClub)return p;
 const t=pickupProgress??(phase==='plan'?0:null);
 if(t===null)return p;
 const bag=bagBasis(state,mirror),[,x,,f]=bag,base=[robot[0],height(...robot),robot[1]];
 const at=(a,b,c)=>add(base,add(mul(x,a),add(mul(up,b),mul(f,c))));
 const ground=mirror?mirror.ground(groundHeight):groundHeight;
 const caddieStance=authoredPose({...state,aim:bagFacing(robot),swingFit:null},mirror);
 const idx=bagSlot(selectedClub),stored=storedClub(bag,idx,selectedClub);
 p.heldSlot=t>=pickupGripAt?idx:-1;
 const travel=pickupTravel(t),settle=smooth(.875,1,t),setTurn=smooth(.02,.30,t)*(1-smooth(.715,.96,t));
 const reachArm=smooth(.31,.47,t)*(1-smooth(.66,.88,t));
 const rootZ=-(1.108+CADDIE_OFFSET)*travel, root=at(-.825,0,rootZ);
 const yaw=-Math.PI*.50*setTurn,forward=unit(add(mul(x,Math.cos(yaw)),mul(f,Math.sin(yaw))),x);
 const side=unit(add(mul(f,Math.cos(yaw)),mul(x,-Math.sin(yaw))),f);
 const walk=smooth(.02,.075,t)*(1-smooth(.32,.385,t))+smooth(.64,.705,t)*(1-smooth(.88,.947,t));
 const bob=.025*Math.sin(t*56)*walk,tilt=.085*reachArm;
 const offsetY=ground(root[0],root[2])-base[1];
 const core=add(root,mul(up,offsetY+bob));
 const buildHip=add(core,mul(up,.907-.016*walk)),buildChest=add(core,add(mul(forward,.054+tilt),mul(up,1.394-tilt*.30)));
 const h=lerp(buildHip,p.hip,settle),c=lerp(buildChest,p.chest,settle);
 const front=unit(lerp(forward,p.torsoFront,settle),x),s=unit(lerp(side,p.torsoSide,settle),f),u=unit(sub(c,h));
 const neck=lerp(add(buildChest,mul(up,.174)),p.neck,settle);
 const head=lerp(add(buildChest,add(mul(up,.291),mul(forward,.029))),p.head,settle);
 const lookTarget=stored.shaftTip;
 const look=unit(lerp(unit(add(forward,mul(up,-.08))),unit(sub(lookTarget,head)),reachArm));
 const gaze=relaxedHeadPitch(unit(lerp(look,p.gaze,settle),p.gaze)),headSide=unit(cross(gaze,up),s),headUp=unit(cross(headSide,gaze),up);
 const hipLine=unit(lerp(side,p.hipLine,settle),p.hipLine),hipFront=unit(lerp(forward,p.hipFront,settle),p.hipFront);
 const targetRig={...p,hip:h,chest:c,neck,head,gaze,headSide,headUp,
  hipLine,hipFront,torsoSide:s,torsoUp:u,torsoFront:front,pelvisUp:unit(lerp(up,p.pelvisUp,settle))};
 const walkingSpine=spineFrames(buildHip,buildChest,side,side,unit(sub(buildChest,buildHip)),up,mul(forward,reachArm*.041));
 targetRig.spine=walkingSpine.map(([a,x,y],i)=>{
  const [b,nextX,nextY]=p.spine[i],v=unit(lerp(y,nextY,settle),nextY);
  const w=unit(reject(lerp(x,nextX,settle),v),nextX);
  return [lerp(a,b,settle),w,v,cross(v,w)];
 });
 const heldLength=length(sub(stored.shaftTip,stored.grip));
 const rim=stored.opening[1];
 // Reach for exposed steel, not a grip point below the rim. Withdraw along
 // the shaft's axis and only move across the bag after the butt is clear.
 const aboveRim=.081+.030*smooth(.17,.34,stored.shaftTip[1]-rim);
 const grabT=(rim+aboveRim-stored.grip[1])/(stored.handleAxis[1]*heldLength);
 const grab=lerp(stored.grip,stored.shaftTip,grabT);
 // The reach comes around the rim, then follows this shaft to its own
 // divider. Going straight from the default hand pose sweeps across
 // neighbouring heads and makes the contact read like the wrong slot.
 const approach=add(grab,add(mul(stored.handleAxis,.130),mul(forward,-.085)));
 const reachFromApproach=smooth(.41,pickupGripAt,t);
 const lift=smooth(pickupGripAt,.651,t);
 const apart=smooth(.652,.697,t),withdraw=smooth(.680,.741,t),transfer=smooth(.735,.932,t);
 const holdT=grabT*(1-transfer)+RIGHT_GRIP/heldLength*transfer;
 const buttHeight=clubButt(stored.grip,stored.handleAxis)[1];
 const liftDistance=(rim+.078-buttHeight)/stored.handleAxis[1];
 const extracted=add(grab,add(mul(stored.handleAxis,liftDistance*lift),add(mul(f,.38*withdraw),mul(x,-.32*apart))));
 const carry=add(core,add(mul(up,1.095),add(mul(forward,.20),add(mul(side,-.19),mul(x,-.32)))));
 // Carry outside the shoulder, then go around the waist before the
 // hands meet at address. Neither a shaft nor its small cap cuts the torso.
 const aroundWaist=smooth(.855,.884,t)*(1-smooth(.930,.974,t));
 const carryClearance=add(mul(up,-.30),add(mul(front,.10),mul(s,-.17)));
 const heldHand=add(lerp(extracted,carry,transfer),mul(carryClearance,aroundWaist));
 const turnSide=unit(cross(up,f),x),carryTurn=transfer*2.68;
 const getShaft=unit(twist(stored.handleAxis,turnSide,carryTurn),stored.handleAxis);
 // Transport the shaft and its roll basis together; projecting a body
 // axis onto the rotating shaft can go singular partway through the lift.
 const getSide=unit(reject(twist(stored.clubSide,turnSide,carryTurn),getShaft),stored.clubSide);
 const getGrip=sub(heldHand,mul(getShaft,holdT*heldLength));
 let grip=lerp(getGrip,p.grip,settle);
 const turnAxis=cross(getShaft,p.handleAxis);
 const axis=unit(twist(getShaft,unit(turnAxis,getSide),settle*Math.atan2(length(turnAxis),dot(getShaft,p.handleAxis))),p.handleAxis);
 // Blend only the intended length, not two grip-to-heel vectors whose
 // interpolation would visibly shorten the club while it turns.
 const reach=heldLength+(length(sub(p.shaftTip,p.grip))-heldLength)*settle;
 const transportedRoll=(shaft,side)=>{
   const crossAxis=cross(shaft,p.handleAxis),turn=Math.atan2(length(crossAxis),dot(shaft,p.handleAxis));
   return twist(side,unit(crossAxis,side),turn);
 };
 const carriedSide=unit(reject(twist(getSide,unit(turnAxis,getSide),settle*Math.atan2(length(turnAxis),dot(getShaft,p.handleAxis))),axis),getSide);
 const endSide=transportedRoll(twist(stored.handleAxis,turnSide,2.68),twist(stored.clubSide,turnSide,2.68));
 const rollToAddress=Math.atan2(dot(cross(endSide,p.clubSide),p.handleAxis),dot(endSide,p.clubSide));
 const clubSide=unit(twist(carriedSide,axis,settle*rollToAddress),p.clubSide);
 const shoulderFor=(arm,sign)=>lerp(add(c,add(mul(s,.203*sign),mul(up,.016))),arm.shoulder,settle);
 const isPutting=state.swingClub==='putt';
 const trailStation=holdT*heldLength*(1-settle)+RIGHT_GRIP*settle;
 const soloBlend=1-smooth(.855,.985,t);
 // Once the club clears the bag, keep the wrist inside both arms'
 // working reach, moving the club with it rather than stretching skin.
 if(t>.675&&t<1){
   const carryWeight=smooth(.675,.738,t),leadWeight=smooth(.89,.99,t);
   for(let pass=0;pass<2;pass++)for(const [i,sign,station,weight,solo] of [[0,1,LEFT_GRIP,leadWeight,0],[1,-1,trailStation,carryWeight,soloBlend]]){
     if(!weight)continue;
     const palm=twist(clubSide,axis,wristRoll(sign,isPutting));
     const g=golfGlove(sign,isPutting,add(grip,mul(axis,station)),axis,palm,p.bladeF,{solo});
     const span=sub(g.wrist,shoulderFor(p.arms[i],sign)),distance=length(span),excess=Math.max(0,distance-.585);
     if(excess>0)grip=sub(grip,mul(span,excess/distance*weight));
   }
 }
 const shaftTip=add(grip,mul(axis,reach));
 const bladeUp=unit(lerp(mul(getShaft,-1),p.bladeUp,settle),p.bladeUp),bladeF=unit(cross(clubSide,bladeUp),p.bladeF);
 const clubHead=sub(shaftTip,clubSocket(clubSide,bladeUp,bladeF));
 Object.assign(targetRig,{pickup:{slot:idx,opening:stored.opening,axis:stored.handleAxis,grab,butt:clubButt(grip,axis)},grip,shaftTip,clubHead,clubSide,bladeUp,bladeF,handleAxis:axis,showClub:t>=pickupGripAt});
 targetRig.arms=p.arms.map((arm,i)=>{
   const sign=i===0?1:-1;
   const shoulder=shoulderFor(arm,sign);
   const idle=add(core,add(mul(up,.842),add(mul(s,sign*.243),mul(front,.115+sign*walk*.105*Math.sin(t*49)))));
   const putt=isPutting;
   const shaftPalm=twist(clubSide,axis,wristRoll(sign,putt));
   const reaching=i===1?smooth(.285,.409,t):smooth(.845,.981,t);
   // Use one hand mesh through the entire motion. Approach open, close on
   // the actual shaft; the free hand stays relaxed until the club arrives.
   const gripAmount=i===1?smooth(.398,pickupGripAt,t):smooth(.900,.993,t);
   const point=i===1?(t<pickupGripAt?lerp(approach,grab,reachFromApproach):heldHand):add(grip,mul(axis,LEFT_GRIP));
   const hand=i===1&&t>=pickupGripAt
     ?add(grip,mul(axis,trailStation))
     :lerp(lerp(idle,point,reaching),arm.hand,settle);
   const solo=i===1?soloBlend:0;
   const closed=golfGlove(sign,putt,hand,axis,shaftPalm,bladeF,{solo});
   // At rest the forearm folds forward; the elbow points behind it.
   const relaxedPole=add(mul(front,-.88),add(mul(s,sign*.18),mul(up,-.12)));
   const reachPole=add(mul(front,-.38),add(mul(s,sign*.54),mul(up,-.71)));
   const pole=lerp(lerp(relaxedPole,reachPole,reaching),sub(arm.elbow,shoulder),settle);
   const freeElbow=joint(shoulder,hand,pole,upperArm,forearm);
   const open=pickupFreeGlove(targetRig,{wrist:hand,elbow:freeElbow},sign);
   const glove=blendPickupGlove(open,closed,gripAmount);
   const wrist=glove.wrist,elbow=joint(shoulder,wrist,pole,upperArm,forearm);
   return {shoulder,hand,wrist,palm:glove.palmFrame[3],elbow,glove,gripAmount};

 });
 // Shift out of the side-on golf stance into short, alternate
 // footsteps. These are world-space planted targets, not cumulative
 // offsets on the already-wide golf stance. The last step offsets to
 // the addressed foot even when the new aim does not face the bag.
 targetRig.legs=p.legs.map((leg,i)=>{
   const sign=i===0?1:-1,reach=1.145+CADDIE_OFFSET,parked=caddieStance.legs[i];
   const toeAt=(side,z)=>at(-.825+side,0,z),lane=sign*.092;
   const steps=i===0?[
     [.075,.150,toeAt(lane,-.414*reach)],[.214,.277,toeAt(lane,-.889*reach)],
     [.650,.717,toeAt(lane,-.755*reach)],[.770,.829,toeAt(lane,-.332*reach)],
     [.874,.953,leg.toe],
   ]:[
     [.020,.077,toeAt(lane,-.265*reach)],[.149,.215,toeAt(lane,-.710*reach)],
     [.277,.343,toeAt(lane,-1.055*reach)],[.716,.772,toeAt(lane,-.526*reach)],
     [.829,.874,leg.toe],
   ];
   let plant=parked.toe,toe=plant,gain=0;
   for(const [a,b,target] of steps){
     if(t<a)break;
     if(t>=b){toe=plant=target;continue;}
     const step=sat((t-a)/(b-a)),lift=Math.sin(Math.PI*step);
     toe=lerp(plant,target,smooth(0,1,step));
     gain=(.052+.034*smooth(.16,.60,length(sub(target,plant))))*lift*lift;
     break;
   }
   toe=[...toe];
   const toeYaw=-setTurn*.96;
   const gaitDirection=unit(add(mul(x,Math.cos(toeYaw)),mul(f,Math.sin(toeYaw))),x);
   const finished=smooth(steps.at(-1)[0],steps.at(-1)[1],t);
   const toeDir=unit(lerp(gaitDirection,unit(reject(sub(leg.toe,leg.heel),up),x),finished),x);
   const shoe=sub(toe,mul(toeDir,.229));
   toe[1]=ground(toe[0],toe[2])+.055+gain;
   shoe[1]=ground(shoe[0],shoe[2])+.062+gain;
   const ankle=add(lerp(toe,shoe,.61),mul(up,.076));
   const hip=add(h,mul(hipLine,sign*.119));
   return {hip,ankle,toe,heel:shoe,knee:joint(hip,ankle,lerp(add(front,mul(s,sign*.31)),sub(leg.knee,hip),settle),.413,.414)};
 });
 return targetRig;
}
// A low-key two-bar groove while the player is choosing a shot. The
// choreography is entirely cosmetic and never changes the authored swing.
// A relaxed arm hangs with the palm facing its own thigh. The
// finger row is ordered thumb-to-little along the forward edge on both
// hands; only the direction the fingers curl is mirrored.
export function relaxedHandPose(rig,arm,side){
 const down=unit(add(mul(up,-1),add(mul(rig.torsoFront,.20),mul(rig.torsoSide,side*.15))));
 const reach=unit(lerp(unit(sub(arm.wrist,arm.elbow),down),down,.39),down);
 const across=unit(reject(rig.torsoFront,reach),rig.torsoSide);
 const palmNormal=mul(unit(cross(across,reach),rig.xAxis),side);
 const frame=[arm.wrist,across,reach,palmNormal],at=(x,y,z)=>add(arm.wrist,add(mul(across,x),add(mul(reach,y),mul(palmNormal,z))));
 const fingers=[.041,.046,.042,.034].map((span,j)=>{
  const x=.019-j*.012;
  return [at(x,.035,0),at(x*1.10,.044+span*.43,.005),at(x*1.14,.043+span,.017)];
 });
 return {frame,fingers,thumb:[at(.016,.008,0),at(.030,.021,.005),at(.035,.035,.012),at(.031,.050,.019)]};
}

function pickupFreeGlove(rig,arm,side){
 const {frame,fingers,thumb}=relaxedHandPose(rig,arm,side);
 const [wrist,x,y,normal]=frame,z=mul(normal,side);
 const at=(a,b,c)=>add(wrist,add(mul(x,a),add(mul(y,b),mul(normal,c))));
 return {wrist,heel:at(0,.009,0),palmBase:at(0,.022,0),knuckles:at(0,.037,.001),
  palmFrame:[at(0,.028,0),x,y,z],free:1,
  fingers:fingers.map(([a,b,c])=>[a,lerp(a,b,.57),b,lerp(b,c,.55),c]),
  thumb:[thumb[0],lerp(thumb[0],thumb[1],.62),thumb[1],thumb[2],thumb[3]]};
}
function blendPickupGlove(open,closed,t){
 if(t<=0)return open;
 if(t>=1)return closed;
 const at=key=>lerp(open[key],closed[key],t);
 const [a,ax,ay,az]=open.palmFrame,[b,bx,by,bz]=closed.palmFrame;
 const y=unit(lerp(ay,by,t),by),x=unit(reject(lerp(ax,bx,t),y),bx);
 return {wrist:at('wrist'),heel:at('heel'),palmBase:at('palmBase'),knuckles:at('knuckles'),free:1-t,
  palmFrame:[lerp(a,b,t),x,y,unit(lerp(az,bz,t),bz)],
  fingers:open.fingers.map((f,i)=>f.map((p,j)=>lerp(p,closed.fingers[i][j],t))),
  thumb:open.thumb.map((p,i)=>lerp(p,closed.thumb[i],t))};
}

const HAND_VISUAL_SCALE=1.5;
// Add material to the back of a gripping hand, not toward the shaft.
// The fingertip contact patches and wrist/socket positions stay fixed.
export function handVisualPoint(point,wrist,centre,palm,free){
 const open=add(wrist,mul(sub(point,wrist),HAND_VISUAL_SCALE));
 const positive=dot(sub(point,centre),palm);
 const raise=(HAND_VISUAL_SCALE-1)*Math.max(0,positive-.021)*smooth(.020,.036,positive);
 return lerp(add(point,mul(palm,raise)),open,free);
}

function displayPose(state,mirror){
 if(!state.planningIdle||state.studio||state.pickupProgress!=null||state.swingProgress>0||
    (state.phase!=null&&state.phase!=='plan'&&state.phase!=='waiting'))return pickupPose(state,authoredPose(state,mirror),mirror);
 const {robot,groundHeight=height}=state,aim=bagFacing(robot);
 const t=(Number.isFinite(state.idleTime)?state.idleTime:0)%32;
 // Harmonics share one period so the animation stays smooth across wraps.
 const beat=t*Math.PI/2,step=Math.sin(beat),pulse=Math.cos(2*beat);
 const breath=.006*Math.sin(beat*.5+.38)+.003*Math.sin(beat*1.5-.44);
 const f=unit([aim[0]-robot[0],0,aim[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const y0=height(...robot),base=[robot[0],y0,robot[1]];
 const at=(x,y,z)=>add(base,add(mul(xAxis,x),add(mul(up,y),mul(f,z))));
 const vec=v=>add(mul(xAxis,v[0]),add(mul(up,v[1]),mul(f,v[2])));
 const hipYaw=.122*Math.sin(beat+.35),chestYaw=-.197*Math.sin(beat-.39);
 const hipLine=vec(turn(hipYaw)),chestLine=vec(turn(chestYaw));
 const hip=at(-.830+.016*Math.cos(beat),.910+.010*pulse,.052*step);
 const chest=at(-.801+.027*Math.cos(beat-.22),1.454+.014*pulse+breath,.092*Math.sin(beat-.25));
 const torsoUp=unit(sub(chest,hip)),hipFront=unit(cross(up,hipLine),xAxis);
 const pelvisUp=unit(add(up,add(mul(hipFront,.035),mul(hipLine,.10*step))));
 const shoulderLine=unit(add(chestLine,mul(up,-.18*Math.sin(beat+.50))));
 const torsoSide=unit(reject(shoulderLine,torsoUp),f);
 const torsoFront=unit(cross(torsoUp,torsoSide),xAxis);
 const neck=add(chest,mul(torsoUp,.178));
 const head=add(neck,add(mul(up,.112),mul(f,.026*Math.sin(beat-.54))));
 const gaze=unit(add(torsoFront,add(mul(torsoSide,.176*Math.sin(beat-.58)),mul(up,-.085+.064*Math.cos(2*beat-.24)))));
 const headSide=unit(cross(gaze,up),f),headUp=unit(cross(headSide,gaze),up);
 const spine=spineFrames(hip,chest,hipLine,torsoSide,torsoUp,pelvisUp,mul(hipFront,.027+.025*Math.cos(beat-.26)));
 const footGround=mirror?mirror.ground(groundHeight):groundHeight;
 const arms=[],legs=[];
 for(const sign of [1,-1]){
   const shoulder=add(chest,add(mul(torsoSide,sign*.188),add(mul(torsoUp,.022+.010*sign*step),mul(torsoFront,-.009*sign*step))));
   const hand=add(chest,add(mul(torsoSide,sign*(.258+.054*Math.sin(beat-.43)*sign)),
      add(mul(torsoUp,-.502+.035*pulse+.029*step*sign),mul(torsoFront,.090+.099*Math.cos(beat-.30)*sign))));
   const elbow=joint(shoulder,hand,add(mul(torsoSide,sign*.70),add(mul(torsoFront,-.61),mul(up,-.26))),upperArm,forearm);
   arms.push({shoulder,elbow,hand,wrist:hand,palm:torsoFront,glove:null});
   const toe=at(-.674,0,.254*sign),heel=at(-.903,0,.252*sign);
   toe[1]=footGround(toe[0],toe[2])+.055;
   const lift=.039*Math.max(0,sign*Math.sin(beat-.31))**1.5;
   heel[1]=footGround(heel[0],heel[2])+.062+lift;
   const ankle=add(lerp(toe,heel,.61),mul(up,.076));
   const socket=add(hip,mul(hipLine,sign*.119));
   const knee=joint(socket,ankle,add(mul(xAxis,1),mul(f,sign*.31)),.413,.414);
   legs.push({hip:socket,knee,ankle,toe,heel});
 }
 // Club frame fields are retained for generic pose consumers, but no
 // club is carried or removed from the bag until the actual pickup starts.
 const carry={grip:hip,clubHead:hip,shaftTip:hip,shaft:up,shaftLength:0,
              clubUp:up,clubSide:f,clubFace:xAxis,bladeUp:up,bladeF:f,handleAxis:up};
 return {...carry,showClub:false,heldSlot:-1,relaxedHands:true,hip,chest,neck,head,arms,legs,
  hipYaw,chestYaw,hipLine,hipFront,pelvisUp,spine,torsoUp,torsoSide,torsoFront,gaze,headSide,headUp,xAxis,f};
}

export function robotPose(state){
 const mirror=stanceMirror(state),p=displayPose(state,mirror);
 if(!mirror)return p;
 const {point,vector}=mirror;
 for(const k of ['grip','clubHead','hip','chest','neck','head','shaftTip'])p[k]=point(p[k]);
 for(const k of ['shaft','hipLine','hipFront','torsoUp','torsoSide','torsoFront','gaze','headSide','headUp','xAxis','f','clubUp','clubSide','clubFace','bladeUp','bladeF','handleAxis'])p[k]=vector(p[k]);
 if(p.pelvisUp)p.pelvisUp=vector(p.pelvisUp);
 p.spine=p.spine.map(([o,...axes])=>[point(o),...axes.map(vector)]);
 if(p.pickup){const {opening,grab,butt,axis}=p.pickup;p.pickup={...p.pickup,opening:point(opening),grab:point(grab),butt:point(butt),axis:vector(axis)};}
 for(const arm of p.arms){
  for(const k of ['shoulder','elbow','hand','wrist'])arm[k]=point(arm[k]);
  arm.palm=vector(arm.palm);
  if(arm.skinRoll){arm.skinRoll.upper=vector(arm.skinRoll.upper);arm.skinRoll.fore=vector(arm.skinRoll.fore);arm.skinRoll.roll*=-1;}
  const g=arm.glove;if(!g)continue;
  const [origin,...basis]=g.palmFrame;
  g.wrist=arm.wrist;g.heel=point(g.heel);g.palmBase=point(g.palmBase);g.knuckles=point(g.knuckles);g.palmFrame=[point(origin),...basis.map(vector)];
  g.fingers=g.fingers.map(f=>f.map(point));g.thumb=g.thumb.map(point);
 }
 for(const leg of p.legs)for(const k of ['hip','knee','ankle','heel','toe'])leg[k]=point(leg[k]);
 return p;
}
// A rotation-minimizing elbow frame travels with each shoulder-to-wrist
// line. Pick a continuous swivel through the whole authored swing, rather
// than projecting today's shoulder pole independently each frame. At a pole
// crossing that old projection could flip through nearly 180 degrees.
function padding(p,a,b,r){
 const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2];
 const dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2];
 const t=sat((dx*ax+dy*ay+dz*az)/Math.max(EPS,ax*ax+ay*ay+az*az));
 return Math.max(0,r-Math.hypot(dx-ax*t,dy-ay*t,dz-az*t));
}
const elbowTracks=new Map();
function armSwivelTrack(animation,selectedClub,reach){
 const key=animation+':'+reach;
 if(elbowTracks.has(key))return elbowTracks.get(key);
 const count=82,bins=45,steps=(bins-1)/2,step=(.84*Math.PI)/steps;
 const samples=Array.from({length:count+1},(_,i)=>
  authoredPose({robot:[0,0],aim:[0,1],swingAnimation:animation,selectedClub,swingProgress:i/count},null,true));
 const angles=Array.from({length:bins},(_,i)=>[Math.cos(step*(i-steps)),Math.sin(step*(i-steps))]);
 const tracks=[];
 // Check both arms against each other without moving the fixed grip.
 for(const side of [0,1,0]){
  const frames=[],backtrace=[],previous=new Float64Array(bins);
  for(const [index,p] of samples.entries()){
   const arm=p.arms[side],span=unit(sub(arm.wrist,arm.shoulder)),previousFrame=frames.at(-1);
   const pole=unit(reject(arm.bend,span),p.torsoSide);
   const u=previousFrame?transport(previousFrame.u,previousFrame.span,span):pole;
   const v=cross(span,u),preferred=unit(reject(unit(sub(arm.wrist,arm.glove.palmBase)),span),pole);
   const demand=smooth(.008,.22,index/count)*(1-smooth(.610,.667,index/count))+.86*smooth(.682,.775,index/count);
   frames.push({u,span});
   const trace=new Uint8Array(bins),current=new Float64Array(bins);
   const other=p.arms[1-side],otherSpan=unit(sub(other.wrist,other.shoulder));
   const otherElbow=tracks[1-side]?joint(other.shoulder,other.wrist,tracks[1-side](index/count,otherSpan),upperArm,forearm):null;
   const pair=otherElbow?[lerp(other.shoulder,otherElbow,.20),otherElbow,lerp(otherElbow,other.wrist,.72)]:null;
   const shaftA=lerp(p.grip,p.shaftTip,.14),shaftB=p.shaftTip;
   const clearPart=(sample,r,weight)=>{
    const x=sub(sample,p.chest);
    const mx=dot(x,p.torsoSide)/(.164+r),my=dot(x,p.torsoUp)/(.164+r),mz=(dot(x,p.torsoFront)-.015)/(.110+r);
    const hull=Math.max(0,1-Math.hypot(mx,my,mz));
    const head=Math.max(0,.142+r-length(sub(sample,p.head)));
    const crossing=pair?Math.max(padding(sample,pair[0],pair[1],r+.048),padding(sample,pair[1],pair[2],r+.048)):0;
    const shaft=padding(sample,shaftA,shaftB,r+.012);
    return weight*(7.5*hull*hull+480*head*head+245*crossing*crossing+96*shaft*shaft);
   };
   const armPenalty=e=>clearPart(lerp(arm.shoulder,e,.37),.048,.50)+
     clearPart(lerp(arm.shoulder,e,.65),.058,.84)+clearPart(e,.044,1)+
     clearPart(lerp(e,arm.wrist,.36),.054,1)+clearPart(lerp(e,arm.wrist,.66),.039,.80);
   const distanceToChest=q=>{
    const d=sub(q,p.chest);
    return Math.hypot(dot(d,p.torsoSide)/.215,(dot(d,p.torsoUp)+.025)/.231,dot(d,p.torsoFront)/.162);
   };
   for(let j=0;j<bins;j++){
    const [x,y]=angles[j],option=add(mul(u,x),mul(v,y));
    const elbow=joint(arm.shoulder,arm.wrist,option,upperArm,forearm);
    const danger=Math.max(0,1-distanceToChest(elbow));
    const upperInside=Math.max(0,1-distanceToChest(lerp(arm.shoulder,elbow,.67)));
    const foreInside=Math.max(0,1-distanceToChest(lerp(elbow,arm.wrist,.44)));
    const upper=sub(elbow,arm.shoulder);
    // The front-facing, shot-side arm (lead left) stays down as
    // it crosses the torso. Wrist alignment alone can select the upper
    // branch beside the helmet; the trail arm also needs room to fold.
    const lead=side===0,h=dot(upper,p.torsoUp),outside=(lead?1:-1)*dot(upper,p.torsoSide);
    const fold=smooth(.16,.42,index/count)*(1-smooth(.55,.672,index/count));
    const lift=Math.max(0,upper[1]-(lead?.080:.113-.138*fold),h-(lead?.099:.126-.150*fold));
    const inward=Math.max(0,-outside-(lead?.11:.19));
    const shoulderFold=(lead?155:205)*lift**2+
      (lead?60:26)*inward**2*smooth(-.23,-.025,h);
    // These are bounded anatomical flexion branches, not angles on
    // a circle. Crossing the old modulo seam let a trail shoulder roll a
    // complete revolution even though each individual frame looked valid.
    const rotation=(j-steps)/steps;
    const fit=(1-.64*demand)*(.65-.65*dot(option,pole))+
      1.77*demand*(1-dot(option,preferred))+16*danger**2+12*foreInside**2+4*upperInside**2+shoulderFold+armPenalty(elbow)+
      .44*rotation**2+.42*Math.abs(rotation)**6;
    let best=Infinity,from=j;
    for(let d=-3;d<=3;d++){
     const k=j+d;if(k<0||k>=bins)continue;
     const cost=previous[k]+.145*d*d;
     if(cost<best){best=cost;from=k;}
    }
    current[j]=fit+best;trace[j]=from;
   }
   previous.set(current);backtrace.push(trace);
  }
  let best=0;
  for(let i=1;i<bins;i++)if(previous[i]<previous[best])best=i;
  const path=[];
  for(let i=count;i>=0;i--){path[i]=best;best=backtrace[i][best];}
  const anglesAlong=path.map(k=>(k-steps)*step);
  const weights=[1,6,15,20,15,6,1];
  const keys=anglesAlong.map((_,i)=>[i/count,weights.reduce((sum,w,k)=>sum+w*anglesAlong[Math.min(count,Math.max(0,i+k-3))],0)/64]);
  const roll=motionCurve(keys,k=>[k[1]]);
  tracks[side]=(t,to)=>{
   const from=frames[Math.round(t*count)];
   return twist(transport(from.u,from.span,to),to,roll(t)[0]);
  };
 }
 // The elbow plane defines flexion; it must not also crank the whole
 // painted sleeve. Build separate rotation-minimizing tracks for upper
 // shell and gauntlet, with a soft limit on the plausible axial twist.
 const turnAround=(from,to,axis)=>Math.atan2(dot(axis,cross(from,to)),dot(from,to));
 const wrap=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
 for(const [side,track] of tracks.entries()){
  const skins=[];
  let upperPhase=0,forePhase=0,earlierHinge=null,relative=0;
  for(const [i,p] of samples.entries()){
   const arm=p.arms[side],span=unit(sub(arm.wrist,arm.shoulder));
   const elbow=joint(arm.shoulder,arm.wrist,track(i/count,span),upperArm,forearm);
   const upper=unit(sub(elbow,arm.shoulder)),fore=unit(sub(arm.wrist,elbow));
   const hinge=unit(cross(upper,fore),p.torsoSide),previous=skins.at(-1);
   if(previous){
    upperPhase+=turnAround(transport(earlierHinge,previous.upper,upper),hinge,upper);
    forePhase+=turnAround(transport(earlierHinge,previous.fore,fore),hinge,fore);
   }
   const upperNeutral=previous?transport(previous.upperNeutral,previous.upper,upper):hinge;
   const foreNeutral=previous?transport(previous.foreNeutral,previous.fore,fore):hinge;
   const upperSkin=twist(upperNeutral,upper,.98*Math.tanh(upperPhase*.62));
   const foreSkin=twist(foreNeutral,fore,1.14*Math.tanh(forePhase*.68));
   const bridge=transport(upperSkin,upper,fore),angle=turnAround(bridge,foreSkin,fore);
   relative+=wrap(angle-relative);
   skins.push({upper,fore,upperNeutral,foreNeutral,upperSkin,foreSkin,relative});
   earlierHinge=hinge;
  }
  track.skinAt=(t,upper,fore)=>{
   const at=t*count,i=Math.min(count-1,Math.floor(at)),weight=at-i,a=skins[i],b=skins[i+1];
   const blend=(key,bone,to)=>{
     const first=transport(a[key],a[bone],to),second=transport(b[key],b[bone],to);
     return twist(first,to,turnAround(first,second,to)*weight);
   };
   const u=blend('upperSkin','upper',upper),f=blend('foreSkin','fore',fore);
   const phase=a.relative+(b.relative-a.relative)*weight;
   const actual=turnAround(transport(u,upper,fore),f,fore);
   return {upper:u,fore:f,roll:phase+wrap(actual-phase)};
  };
 }
 if(elbowTracks.size<90)elbowTracks.set(key,tracks);
 return tracks;
}
// A lumbar link and the rib cage turn independently. Build continuous
// frames on the curved centerline, rather than pointing one tube hip-to-chest.
function spineFrames(hip,chest,hipLine,torsoSide,torsoUp,pelvisUp,hinge){
 const a=add(hip,mul(pelvisUp,.037)),b=sub(chest,mul(torsoUp,.128));
 const axis=sub(b,a),reach=length(axis);
 const c1=add(add(a,mul(pelvisUp,reach*.36)),hinge);
 const c2=sub(b,mul(torsoUp,reach*.37));
 const centre=t=>lerp(lerp(lerp(a,c1,t),lerp(c1,c2,t),t),lerp(lerp(c1,c2,t),lerp(c2,b,t),t),t);
 return [.00,.18,.39,.61,.82,1].map(t=>{
  const y=unit(sub(centre(Math.min(1,t+.002)),centre(Math.max(0,t-.002))),torsoUp);
  const x=unit(reject(lerp(hipLine,torsoSide,smooth(0,1,t)),y),hipLine);
  return [centre(t),x,y,unit(cross(y,x))];
 });
}
const reachChoreography=motionCurve([
 [0,.573,.560],[.08,.575,.557],[.18,.575,.532],[.28,.577,.475],
 [.40,.575,.416],[.50,.574,.412],[.58,.574,.411],[.62,.572,.467],
 [.659,.568,.516],[.690,.563,.569],[.742,.543,.577],[.784,.495,.565],
 [.840,.428,.500],[.913,.395,.454],[1,.369,.429],
],k=>k.slice(1));
// The two shoulder-to-wrist reach targets define a circle. Use the
// nearest point on that circle to the original hand path, so the shaft
// remains a single rigid object and neither elbow has to telescope.
function fitGrip(grip,left,right,l,r){
 const span=sub(right,left),d=length(span);
 if(d<.05)return grip;
 const axis=mul(span,1/d);
 const along=(l*l-r*r+d*d)/(2*d);
 const mid=add(left,mul(axis,along));
 const outward=reject(sub(grip,mid),axis);
 if(length(outward)<.025)return grip;
 const radius=Math.sqrt(Math.max(.001,l*l-along*along));
 const delta=sub(add(mid,mul(unit(outward),radius)),grip);
 const jump=length(delta);
 return add(grip,mul(delta,jump>.001?.24*Math.tanh(jump/.24)/jump:1));
}
function authoredPose({robot,aim,swingProgress=0,swingClub='full',swingAnimation,selectedClub,studio=false,groundHeight=height,swingFit=null},mirror,guideOnly=false){
 const t=sat(swingProgress),isPutt=swingClub==='putt';
 // Display distances in local metres without flattening the slope under the feet.
 const f=unit([aim[0]-robot[0],0,aim[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const y0=guideOnly?0:(studio?groundHeight:height)(...robot),base=[robot[0],y0,robot[1]];
 const at=(x,y,z)=>add(base,add(mul(xAxis,x),add(mul(up,y),mul(f,z))));
 const vec=v=>add(mul(xAxis,v[0]),add(mul(up,v[1]),mul(f,v[2])));
 const track=isPutt?putterTrack:shapedTracks[swingAnimation]??driverTrack;
 const samplePose=track.points(t);
 // A shallower takeaway keeps the lower hand within a natural shoulder
 // envelope. Ease in and out away from impact so the club face still
 // meets the ball at exactly the same point and speed.
 const top=smooth(.27,.475,t)*(1-smooth(.53,.655,t));
 const finish=smooth(.735,.905,t);
 const drop=isPutt||studio?0:(({pitch:.03,chip:.024,punch:.067,bunker:.02}[swingAnimation]??.017)*top+.021*finish);
 const baseGrip=at(samplePose[0],samplePose[1]-drop,samplePose[2]);
 const localShaft=unit(samplePose.slice(3,6),[0,-1,0]),shaft=vec(localShaft),trackLength=length(track.impact);
 const nominalLength=selectedClub?clubLength(selectedClub,trackLength):trackLength;
 const shaftLength=nominalLength+(swingFit?.shaftAdjustment??0);
 let clubHead=add(add(baseGrip,mul(shaft,trackLength)),swingFit?.headShift??[0,0,0]),grip=sub(clubHead,mul(shaft,shaftLength));
 const clubUp=mul(shaft,-1),sample=Math.round(t*track.count);
 const neutralSide=transport(track.sides[sample],track.shafts[sample],localShaft);
 const [setRoll,releaseRoll]=({chip:[.42,-1.30],pitch:[-.84,-1.12],lob:[1.49,-.99],
   bunker:[1.51,-1.01],punch:[-.81,-1.25]}[swingAnimation]??[-.77,-1.77]);
 const palmSet=isPutt||studio?0:setRoll*smooth(.337,.473,t)*(1-smooth(.533,.643,t))+
   releaseRoll*smooth(.706,.837,t);
 const clubSide=vec(twist(neutralSide,mul(localShaft,-1),samplePose[6]+palmSet));
 const clubFace=cross(clubSide,clubUp);
 // The ideal impact is the center of the face; the actual shaft meets the
 // heel of the head. All hand contact points use that same visible shaft.
 const bladeUp=twist(clubUp,clubSide,isPutt?-.025:-.135),bladeF=cross(clubSide,bladeUp);
 let shaftTip=add(clubHead,clubSocket(clubSide,bladeUp,bladeF));
 const handleAxis=unit(sub(shaftTip,grip),shaft);
 const handleSide=unit(reject(clubSide,handleAxis),clubSide);
 const stroke=samplePose[2]+.043;
 const bodyScale={chip:.41,pitch:.68,lob:.78,bunker:.77,punch:.71}[swingAnimation]??1;
 // Drive the putter with a shoulder pendulum around a quiet chest.
 // The hips do not chase the handle and the head remains over the ball.
 const [hipYaw,hipZ,hipY]=isPutt?[.014,.004*stroke,0]:hips(t).map(x=>x*bodyScale);
 const [chestYaw,chestZ,chestY]=isPutt?[.103*stroke,.14*stroke,.006+.055*stroke*stroke]:chestMotion(t).map(x=>x*bodyScale);
 const [hipDepth,chestDepth,shoulderPitch,headCounter]=isPutt?[0,0,-.68*stroke,-.155*stroke]:balance(t);
 const hipLine=vec(turn(hipYaw)),chestLine=vec(turn(chestYaw));
 const swingDepth=({draw:-.050,hook:-.090,fade:.020,slice:.030}[swingAnimation]??0)*smooth(.15,.43,t)*(1-smooth(.53,.66,t));
 const stance=isPutt?.206:.266, footGround=mirror?mirror.ground(groundHeight):groundHeight;
 const feet=sign=>{
   const toe=at(studio?-.688:-.674+(swingFit?.stanceStep??0),0,(studio?.134:stance)*sign);
   toe[1]=footGround(toe[0],toe[2])+.055;
   const stanceFlare=studio?0:sign*(isPutt?.065:sign===1?.193:.094);
   const roll=stanceFlare+(sign===1||isPutt||studio?0:.620*bodyScale*smooth(.627,.934,t));
   const rise=sign===1||isPutt||studio?0:bodyScale*(.824*smooth(.601,.88,t)-.076*smooth(.92,1,t));
   const footSpan=.229*Math.cos(rise);
   const heel=add(toe,vec([-footSpan*Math.cos(roll),0,-footSpan*Math.sin(roll)]));
   heel[1]=footGround(heel[0],heel[2])+.062+.229*Math.sin(rise);
   const ankle=add(lerp(toe,heel,.61),mul(up,.076));
   return {toe,heel,ankle};
 };
 const supports=guideOnly?null:[feet(1),feet(-1)];
 const hip=studio?at(-.793,.946,0):at((isPutt?-.869:-.850)+hipDepth+swingDepth*.43+(swingFit?.stanceStep??0),(isPutt?.924:.893)+hipY+(swingFit?.bodyLift??0),hipZ);
 if(swingFit&&supports){
   // Bend the knees/waist rather than pulling a foot off turf at the top
   // of a bank. The club path and both hand constraints stay untouched.
   const ceilings=supports.map(({ankle},i)=>{
      const socket=add(hip,mul(hipLine,(i===0?1:-1)*.119));
      return ankle[1]+Math.sqrt(Math.max(.04,.823**2-(socket[0]-ankle[0])**2-(socket[2]-ankle[2])**2));
   });
   const ceiling=Math.min(...ceilings),excess=hip[1]-ceiling;
   if(excess>-.012)hip[1]-=excess>=.012?excess:(excess+.012)**2/.048;
 }
 const shortClub=isPutt||studio?0:Math.max(0,trackLength-nominalLength);
 const strikeSet=smooth(.565,.643,t)*(1-smooth(.722,.804,t));
 const chest=studio?at(-.776,1.478,0):at(
  (isPutt?-.583:-.741)+chestDepth+swingDepth+.42*shortClub-.019*strikeSet+(swingFit?.stanceStep??0),
  (isPutt?1.301:1.429)+chestY-.77*shortClub+.021*strikeSet+(swingFit?.bodyLift??0),chestZ);
 const torsoUp=unit(sub(chest,hip)),hipFront=unit(cross(up,hipLine),xAxis);
 // Pelvis pitch and side bend counter the shoulder tilt. Lead-leg
 // extension lets the belt rise just before the rib cage unwinds.
 const load=isPutt||studio?0:bodyScale*smooth(.06,.43,t)*(1-smooth(.52,.675,t));
 const release=isPutt||studio?0:bodyScale*smooth(.555,.74,t)*(1-.55*smooth(.84,1,t));
 const pelvisUp=unit(add(up,add(mul(hipFront,.07+.22*load-.07*release),mul(hipLine,-.09*load+.14*release))));
 const lumbar=add(mul(hipFront,.037+.133*load-.088*release),mul(hipLine,.065*load-.097*release));
 const shoulderLine=unit(add(chestLine,mul(up,shoulderPitch)));
 const torsoSide=unit(reject(shoulderLine,torsoUp),f);
 const torsoFront=unit(cross(torsoUp,torsoSide),xAxis);
 const neck=add(chest,mul(torsoUp,.179));
 const head=add(neck,add(mul(up,.110),add(mul(xAxis,.018),mul(f,headCounter))));
 const tracking=at(.04,.053,.035);
 const eyesDown=unit(sub(tracking,head));
 const lookDelay=isPutt?smooth(.78,1,t)*.34:smooth(.715,1,t);
 const eyesUp=vec([.41,.054,.91]);
 // The neck follows the shot separately from the shoulder turn. Interpolate
 // a rotation, not a straight normalized blend, to avoid a fast head snap.
 const viewAxis=unit(cross(eyesDown,eyesUp),xAxis);
 const gaze=studio?unit(vec([.998,.043,.039])):relaxedHeadPitch(twist(eyesDown,viewAxis,
  lookDelay*Math.atan2(length(cross(eyesDown,eyesUp)),dot(eyesDown,eyesUp))));
 const headSide=unit(cross(gaze,up),f);
 const headUp=unit(cross(headSide,gaze),up);
 const spine=guideOnly?null:spineFrames(hip,chest,hipLine,torsoSide,torsoUp,pelvisUp,lumbar);
 const arms=[],legs=[];
 const carry=isPutt||studio?0:smooth(.12,.44,t)*(1-smooth(.53,.70,t));
 const crossOver=isPutt||studio?0:smooth(.686,.86,t);
 const shoulder=sign=>{
   // Connected shoulder blades: the lead crosses with the turning chest,
   // then folds after release as the trail arm extends.
   const glide=sign===1?.034*carry-.021*crossOver:-.018*carry+.035*crossOver;
   const travel=isPutt&&!studio?(sign<0?.055*smooth(.06,.268,stroke):-.017*smooth(.043,.194,-stroke)):0;
   return add(chest,add(mul(torsoSide,sign*(.183-.009*carry)+travel),add(mul(torsoUp,.018+.009*carry),mul(torsoFront,glide))));
 };
 if(!isPutt&&!studio){
   const shoulders=[1,-1].map(sign=>{
     const h=mul(handleAxis,handStation(sign));
     const palm=twist(handleSide,handleAxis,wristRoll(sign,false));
     const off=golfGlove(sign,false,h,handleAxis,palm,clubFace).wrist;
     return sub(shoulder(sign),off);
   });
   const [lead,trail]=reachChoreography(t).map(x=>.562+(x-.562)*bodyScale);
   const fit=fitGrip(grip,...shoulders,lead,trail);
   // Leave the entire strike slot untouched, not just the impact frame,
   // so club-head speed and direction are identical at contact.
   const affected=smooth(.076,.206,t)*(1-smooth(.57,.641,t)*(1-smooth(.704,.778,t)));
   const adjust=mul(sub(fit,grip),affected);
   grip=add(grip,adjust);shaftTip=add(shaftTip,adjust);clubHead=add(clubHead,adjust);
 }
 for(const sign of [1,-1]){
   let sb=shoulder(sign);
   const hand=studio?at(-.734,.944,sign*.236):add(grip,mul(handleAxis,handStation(sign)));
   const palm=studio?xAxis:twist(handleSide,handleAxis,wristRoll(sign,isPutt));
   const glove=studio?null:golfGlove(sign,isPutt,hand,handleAxis,palm,clubFace);
   const wrist=glove?.wrist??hand;
   const nearShoulder=sub(wrist,sb);
   // A compact wedge backswing can bring the grip up to the trail shoulder.
   // That blade retracts slightly so the joint does not close to a hairpin.
   if(!isPutt&&!studio){
    const retraction=.035*(1-smooth(.055,.175,length(nearShoulder)))*
      smooth(.010,.060,dot(nearShoulder,torsoFront));
    const crossing=-sign*dot(nearShoulder,torsoSide);
    const acrossChest=.021*smooth(.11,.38,crossing)*smooth(-.02,.085,dot(nearShoulder,torsoFront))*smooth(.08,.27,t);
    sb=add(sb,mul(torsoFront,acrossChest-retraction));
   }
   const addressAmount=studio?0:isPutt?1:1-.95*smooth(.068,.27,t)*(1-smooth(.60,.662,t))-.85*smooth(.680,.80,t);
   const swingPole=add(mul(torsoSide,sign*(sign===1?.35-.18*carry:.33-.39*carry)),
     mul(torsoFront,sign===1?-.24-.05*carry+.18*crossOver:.36*carry-.27+.46*smooth(.49,.65,t)-.21*crossOver));
   const quietPole=add(mul(torsoSide,sign*(sign===1?.25:.45)),mul(torsoFront,-.78));
   const pole=studio?add(mul(torsoFront,-.88),mul(torsoSide,sign*.18)):lerp(swingPole,quietPole,addressAmount);
   const downHint=add(pole,mul(up,sign===1?-.78+.29*crossOver:-.82-.45*carry));
   if(guideOnly){arms.push({shoulder:sb,wrist,glove,bend:downHint});continue;}
   const swingName=Object.hasOwn(shapedTracks,swingAnimation)?swingAnimation:'full';
   const span=unit(sub(wrist,sb),torsoUp);
   const local=[dot(span,xAxis),span[1],dot(span,f)];
   const swivel=isPutt||studio?null:armSwivelTrack(swingName,selectedClub,nominalLength)[sign===1?0:1];
   const bend=swivel?vec(swivel(t,local)):downHint;
   const elbow=joint(sb,wrist,bend,upperArm,forearm);
   const vLoc=d=>[dot(d,xAxis),d[1],dot(d,f)];
   const shell=swivel?.skinAt(t,unit(vLoc(sub(elbow,sb))),unit(vLoc(sub(wrist,elbow))));
   const skinRoll=shell?{upper:vec(shell.upper),fore:vec(shell.fore),roll:shell.roll}:null;
   arms.push({shoulder:sb,elbow,hand,wrist,palm,glove,skinRoll});
   const {toe,heel,ankle}=supports[sign===1?0:1];
   const socket=add(hip,mul(hipLine,sign*.119));
   const kneeTurn=isPutt||studio?0:(sign===1?.21:.50)*smooth(.58,.88,t);
   const knee=joint(socket,ankle,add(mul(xAxis,1),mul(f,sign*.31+kneeTurn)),.413,.414);
   legs.push({hip:socket,knee,ankle,heel,toe});
 }
 return {grip,shaft,shaftLength,clubHead,hip,chest,neck,head,arms,legs,
  hipYaw,chestYaw,hipLine,hipFront,pelvisUp,spine,torsoUp,torsoSide,torsoFront,gaze,headSide,headUp,xAxis,f,clubUp,clubSide,clubFace,bladeUp,bladeF,shaftTip,handleAxis};
}

const armorBase=[.150,.176,.183],seal=[.075,.089,.092],metal=[.56,.63,.64],darkMetal=[.245,.288,.305];
const mix=(a,b,t)=>lerp(a,b,t);
const hex=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(s??'')?s.slice(1).match(/../g).map(x=>parseInt(x,16)/255):fallback;
export const defaultRobotColors=Object.freeze(['#e9edf0','#e8ebee','#ecf0f3','#e5e9ec']);
const keys=['head','arms','torso','legs'];
// A compact cowl with a broad brow and tapered chin. The screen is a
// separate shallow horizontal panel, not a long glass-covered capsule.
const cowlProfile=[[.058,.064,.013],[.088,.087,.009],[.092,.082,-.006]];
const profileCache=new Map();
function makeProfile(name,rows){
 const key=name;
 if(profileCache.has(key))return profileCache.get(key);
 const [a,b,c]=rows;
 const dims=[[0,0,a[2]],[a[0]*.63,a[1]*.70,a[2]],a,b,c,
   [c[0]*.67,c[1]*.70,c[2]],[0,0,c[2]]];
 // Cosine-spaced stations taper into pole caps instead of snapping at
 // thick joins. The differential normals follow even oval-to-blade profiles.
 const stations=[-1,-.91,-.57,-.03,.54,.87,1];
 function section(y){
   if(y<=-1)return dims[0];
   if(y>=1)return dims.at(-1);
   const i=stations.findIndex(h=>h>y)-1;
   const t=(y-stations[i])/(stations[i+1]-stations[i]);
   const left=Math.max(0,i-1),right=Math.min(dims.length-1,i+2);
   const p=dims[left],a=dims[i],b=dims[i+1],q=dims[right],step=stations[i+1]-stations[i];
   const m=step/(stations[i+1]-stations[left]),n=step/(stations[right]-stations[i]);
   const t2=t*t,t3=t2*t;
   return a.map((v,k)=>(2*t3-3*t2+1)*v+(t3-2*t2+t)*m*(b[k]-p[k])
     +(-2*t3+3*t2)*b[k]+(t3-t2)*n*(q[k]-v));
 }
 const exponent=(x)=>Math.sign(x)*Math.abs(x)**.80;
 const point=(y,a)=>{
   const [w,d,z]=section(y),x=Math.cos(a),g=Math.sin(a);
   // Shorten the unsupported lower cap and round off the crown without
   // scaling the visor. Its fitted region remains at its original size.
   const lower=.242,upper=.096;
   const h=y+lower*smooth(.46,1,-y)-upper*smooth(.74,1,y);
   if(g<0){
     const n=(h-(lower-upper)*.5)/(1-(lower+upper)*.5);
     const round=Math.sqrt(Math.max(0,1-n*n));
     const spindle=dims[0][2]+(dims.at(-1)[2]-dims[0][2])*(n+1)*.5;
     const centre=z+(spindle-z)*smooth(0,.82,-g);
     return [Math.max(0,w)*x,h,centre+round*(.065+.005*n)*g];
   }
   return [Math.max(0,w)*exponent(x),h,z+Math.max(0,d)*exponent(g)];
 };
 const result={point,key};
 profileCache.set(key,result);
 return result;
}
const loftCache=new Map();
function loftMesh(profile,radius,lat,lon){
 const key=[profile.key,radius,lat,lon].join();
 if(loftCache.has(key))return loftCache.get(key);
 const local=(y,a)=>{const p=profile.point(y,a);p[1]*=radius;return p;};
 const sample=(y,a)=>{
   const p=local(y,a);
   if(Math.abs(y)>.99999)return {p,n:mul(up,Math.sign(y))};
   const dy=sub(local(Math.min(1,y+.001),a),local(Math.max(-1,y-.001),a));
   const da=sub(local(y,a+.001),local(y,a-.001));
   return {p,n:unit(cross(unit(dy),unit(da)))};
 };
 const rings=Array.from({length:lat+1},(_,j)=>Array.from({length:lon},(_,i)=>
   sample(-Math.cos(j*Math.PI/lat),2*Math.PI*i/lon)));
 const result={rings,sample};
 if(loftCache.size<650)loftCache.set(key,result);
 return result;
}
function style(parts,i){
 const p=Array.isArray(parts)?parts[i]:parts?.[keys[i]];
 const face=i===0?robotFaceModel(robotFaceMood(Number(p?.model))):null;
 const hue=hex(p?.color,hex(defaultRobotColors[i]));
 return {face,hue,shadow:mix(hue,seal,.62)};
}

// Component templates are shared by all poses; the per-frame work is only
// to move the cached points and smooth normals into each articulated frame.
const templates=new Map();
function shellTemplate(r,lat,lon,power){
 const key=[...r.map(v=>v.toFixed(5)),lat,lon,power].join();
 if(templates.has(key))return templates.get(key);
 const exponent=2/power-1;
 const signed=(x,e)=>Math.sign(x)*Math.abs(x)**e;
 const shape=Array.from({length:lat+1},(_,j)=>{
   const h=Math.PI*j/lat;
   return Array.from({length:lon},(_,i)=>{
     const a=Math.PI*2*i/lon,q=[Math.sin(h)*Math.cos(a),Math.cos(h),Math.sin(h)*Math.sin(a)];
     const xyz=q.map(v=>signed(v,power));
     return {p:xyz.map((v,k)=>v*r[k]),n:unit(xyz.map((v,k)=>signed(v,exponent)/r[k]))};
   });
 });
 // Default wearables are reused constantly; don't grow with successive
 // customized robots or very small dimension changes during a swing.
 if(templates.size<256)templates.set(key,shape);
 return shape;
}

// Metres, measured in the face frame: heel-toe radius, face height,
// front-to-back depth, toe rise, rear height, rear width, face bulge, loft.
// Woods have double-curved faces/crowns; irons are compact and toe-weighted;
// the putter is a wide split-back mallet, not a rescaled iron.
const clubHeadShapes={
 driver:[.070,.026,.097,.003,.44,.74,.0037,-.045],
 wood:[.061,.020,.073,.001,.50,.70,.0025,.045],
 hybrid:[.052,.020,.053,.005,.60,.77,.0016,.14],
 iron:[.052,.026,.026,.011,.58,.87,0,.37],
 wedge:[.052,.029,.030,.006,.56,.81,0,.63],
 putter:[.065,.013,.061,0,.80,.89,0,0],
};
const headMeshCache=new Map();
const signedPow=(x,p)=>Math.sign(x)*Math.abs(x)**p;
function clubHeadMesh(kind,compact){
 const key=kind+':'+compact;
 if(headMeshCache.has(key))return headMeshCache.get(key);
 const [width,height,depth,toe,rearH,rearW,bulge,loft]=clubHeadShapes[kind];
 const metalFace=kind!=='driver'&&kind!=='wood'&&kind!=='hybrid';
 const power=kind==='putter'?.53:metalFace?.72:.78;
 const allRings=[
  // z depth, outline spread, vertical lift. Central striking point
  // is z=.005, as on the previous face; lips and the rounded heel/sole
  // run aft of it.
  [0,.28,0],[.013,.65,0],[.035,.91,0],[.075,1,0],
  [.15,1.012,.03],[.32,.98,.12],[.57,rearW,.21],
  [.81,rearW*.81,.18],[.96,rearW*.49,.10],[1,.20,.04],
 ];
 const ringParams=compact?allRings.filter((_,i)=>![0,4,8].includes(i)):allRings;
 const n=compact?22:38;
 const pos=(j,i)=>{
  const [d,r,lift]=ringParams[j];
  const a=i*2*Math.PI/n,c=Math.cos(a),q=Math.sin(a);
  const x=signedPow(c,power)*width*r*(1+(metalFace&&kind!=='putter'?.07*c:0));
  const sy=signedPow(q,power),y=sy*height*r*(1-d*(1-rearH))+toe*c*r-height*lift;
  // Split rear shoulders on the mallet leave an open-looking central scoop.
  const scallop=kind==='putter'?Math.max(0,1-Math.abs(x)/.048)**2*depth*.47*d*d:0;
  return [x,y,.005-depth*d-bulge*r*r+loft*y+scallop];
 };
 const rings=ringParams.map((_,j)=>Array.from({length:n},(_,i)=>{
  const p=pos(j,i),du=sub(pos(j,i+1),pos(j,i-1));
  const dv=sub(pos(Math.min(j+1,ringParams.length-1),i),pos(Math.max(j-1,0),i));
  return {p,n:unit(cross(dv,du),[0,0,1])};
 }));
 const faceNorm=unit([0,-loft,1]),rearNorm=unit([0,loft,-1]);
 const faceCenter=[0,0,.005],rearCenter=[0,-height*.04,.005-depth+(kind==='putter'?depth*.47:0)];
 const grooves=[];
 if(!compact){
  const frontTriangles=[];
  for(let i=0;i<n;i++){
   const k=(i+1)%n;
   frontTriangles.push([faceCenter,rings[0][i].p,rings[0][k].p]);
   for(let j=0;j<3;j++){
    const a=rings[j],b=rings[j+1];
    frontTriangles.push([a[i].p,b[i].p,b[k].p],[a[i].p,b[k].p,a[k].p]);
   }
  }
  const frontZ=(x,y)=>{
   let z=-Infinity;
   for(const [a,b,c] of frontTriangles){
    const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    if(Math.abs(den)<1e-10)continue;
    const k=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;
    const j=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;
    if(Math.min(k,j,1-k-j)>=-1e-7)z=Math.max(z,k*a[2]+j*b[2]+(1-k-j)*c[2]);
   }
   return z+.00024; // shading detail fractionally above the actual milled face
  };
  const nRows=kind==='putter'?3:5;
  for(let i=0;i<nRows;i++){
   const y=(i-(nRows-1)/2)*height*.235,w=width*(.58-.041*Math.abs(i-(nRows-1)/2));
   const parts=Array.from({length:11},(_,j)=>{
    const x=w*(j/5-1),lip=.0006*Math.sin(Math.PI*j/10);
    return [[x,y,frontZ(x,y)],[x,y+lip,frontZ(x,y+lip)]];
   });
   for(let j=1;j<parts.length;j++){
    const a=parts[j-1],b=parts[j],q=[a[0],b[0],b[1],a[1]];
    if(q.every(p=>Number.isFinite(p[2])))grooves.push(q);
   }
  }
 }
 const model={rings,n,faceNorm,rearNorm,metalFace,faceCenter,rearCenter,grooves};
 headMeshCache.set(key,model);
 return model;
}

const shoeSections=[
 // Distance from the heel anchor, half-width, upper height (metres).
 [-.032,0,0],[-.029,.015,.021],[-.024,.026,.037],[-.015,.032,.048],
 [-.003,.036,.055],[.017,.038,.064],[.040,.040,.083],[.064,.041,.102],
 [.087,.043,.109],[.110,.042,.101],[.134,.043,.080],[.160,.046,.062],
 [.188,.051,.046],[.216,.051,.035],[.238,.047,.029],
 [.254,.038,.025],[.266,.024,.016],[.273,.011,.008],[.277,0,0],
];
// A compact heel counter rolls forward into the ankle. Keep the sole
// flat where it bears weight and preserve the original toe/heel pivots.
export function robotShoe(leg,ground){
 const projected=reject(sub(leg.toe,leg.heel),up),along=unit(projected,[1,0,0]);
 const pitchScale=Math.max(.56,Math.min(1.11,length(projected)/.229));
 const across=unit(cross(along,up),[0,0,1]),sides=24;
 const rings=shoeSections.map(([z,w,h])=>Array.from({length:sides},(_,i)=>{
   const a=i*2*Math.PI/sides,c=Math.cos(a),s=Math.sin(a),top=Math.max(0,s);
   // Narrow the upper counter toward the Achilles instead of letting
   // the back rise vertically from the outer corner of the sole.
   const counter=1-smooth(-.025,.078,z);
   const shift=w>0?.013*counter*top**1.25:0;
   const side=Math.sign(c)*Math.abs(c)**.87*w*(1-.18*counter*top);
   const step=z+shift,t=Math.max(0,Math.min(1,step/.229));
   const base=(leg.heel[1]-.061)*(1-t)+(leg.toe[1]-.054)*t;
   const o=add(leg.heel,mul(along,step*pitchScale));
   const p=add(o,mul(across,side));
   const collar=.010*(.59+.41*smooth(-.025,.033,z))*(1-.38*smooth(.226,.276,z));
   const y=w===0?0:s>=0?collar+h*top**.91:collar*(1+s);
   p[1]=Math.max(base,ground(p[0],p[2])+.001)+y;
   return {p,n:up};
 }));
 for(let i=0;i<rings.length;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides,m=(j+sides-1)%sides;
   const width=sub(rings[i][k].p,rings[i][m].p);
   const lengthwise=sub(rings[Math.min(rings.length-1,i+1)][j].p,rings[Math.max(0,i-1)][j].p);
   rings[i][j].n=i===0?mul(along,-1):i===rings.length-1?along:unit(cross(lengthwise,width),up);
 }
 return rings;
}

export function drawRobot(arr,state,{tri,triSurface,triSmooth,bagDraw,soleContact,blenderArmor}){
 const mirror=stanceMirror(state),p=displayPose(state,mirror);
 // The suit is fitted to the same rig. Wind only stirs the loose
 // creases, never the hands, footwear, head, or skeleton.
 const gust=[Number.isFinite(state.windX)?state.windX:0,0,Number.isFinite(state.windZ)?state.windZ:0];
 const windAmount=length(gust)/(5.2+length(gust)),wind=unit(gust,p.torsoFront);
 const clock=Number.isFinite(state.clock)?state.clock*.001:0;
 const windPhase=(clock%40)*Math.PI*.6;
 const [hs,as,ts,ls]=[0,1,2,3].map(i=>style(state.parts,i));
 let robotSurface=true;
 let suppressMesh=false;
 // The artist-authored shell is visual only. Keep the original helmet, hand
 // pose, sole, club and bag outputs (including contact/selection callbacks).
 const nativeArmor=!mirror&&!state.studio&&typeof blenderArmor==='function';
 if(nativeArmor)blenderArmor(p,[hs.hue,as.hue,ts.hue,ls.hue]);
 const armor=state.armorPreview===true;
 if(armor&&soleContact)p.legs.forEach(({toe,heel},i)=>{
   const sole=lerp(toe,heel,.54);
   soleContact(mirror?mirror.point(sole):sole,i);
 });
 const robotFinish=finish=>!robotSurface?finish:
   finish==='emissive'?(armor?'matte':'emissive'):
   armor&&['ceramic','rubber','visor'].includes(finish)?finish:'matte';
 const emit=(c,finish,ps,ns)=>{
   if(suppressMesh)return;
   finish=robotFinish(finish);
   if(triSurface){
     const n=ns?null:unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
     const normals=ns??[n,n,n];
     if(mirror)triSurface(arr,c,finish,[mirror.point(ps[0]),mirror.point(ps[2]),mirror.point(ps[1])],
       [mirror.vector(normals[0]),mirror.vector(normals[2]),mirror.vector(normals[1])]);
     else triSurface(arr,c,finish,ps,normals);
   }else if(mirror)tri(arr,c,mirror.point(ps[0]),mirror.point(ps[2]),mirror.point(ps[1]));
   else tri(arr,c,...ps);
 };
 const face=(c,a,b,d,e,finish='metal')=>{
   emit(c,finish,[a,b,d]);if(e)emit(c,finish,[a,d,e]);
 };
 const quadSmooth=(c,finish,a,b,d,e)=>{
   if(suppressMesh)return;
   if(triSmooth&&!mirror){
     const surface=robotFinish(finish);
     triSmooth(arr,c,surface,a.p,b.p,d.p,a.n,b.n,d.n);
     triSmooth(arr,c,surface,a.p,d.p,e.p,a.n,d.n,e.n);
     return;
   }
   emit(c,finish,[a.p,b.p,d.p],[a.n,b.n,d.n]);
   emit(c,finish,[a.p,d.p,e.p],[a.n,d.n,e.n]);
 };
 const offset=([o,u,v,w],a,b,c)=>[o[0]+u[0]*a+v[0]*b+w[0]*c,o[1]+u[1]*a+v[1]*b+w[1]*c,o[2]+u[2]*a+v[2]*b+w[2]*c];
 function chamber(o,u,v,w,x,y,z,c,cut=.28,finish='metal'){
   const f=[o,u,v,w];
   const edge=[
     [-x*(1-cut),-z],[x*(1-cut),-z],[x,-z*(1-cut)],[x,z*(1-cut)],
     [x*(1-cut),z],[-x*(1-cut),z],[-x,z*(1-cut)],[-x,-z*(1-cut)]
   ];
   const rings=[[-y,.79],[-y*.77,1],[y*.77,1],[y,.79]]
      .map(([h,q])=>edge.map(([a,b])=>offset(f,a*q,h,b*q)));
   for(let j=0;j<3;j++)for(let i=0;i<8;i++){
     const n=(i+1)%8,a=rings[j],b=rings[j+1];
     const tone=j===0?mix(c,seal,.23):j===2?mix(c,metal,.09):c;
     face(tone,a[i],a[n],b[n],b[i],finish);
   }
   for(const [j,sign] of [[0,-1],[3,1]]){
     const center=offset(f,0,y*sign,0);
     for(let i=0;i<8;i++)face(sign>0?mix(c,metal,.04):mix(c,seal,.25),center,rings[j][i],rings[j][(i+1)%8],null,finish);
   }
 }
 // Analytic vertex normals keep a highlight continuous across shell facets.
 function bubble(frame,center,radii,color,lat=9,lon=18,square=1,finish='lacquer'){
   const f=[offset(frame,...center),frame[1],frame[2],frame[3]],basis=[[0,0,0],...frame.slice(1)];
   const rings=shellTemplate(radii,lat,lon,square).map(ring=>ring.map(({p,n})=>({
     p:offset(f,p[0],p[1],p[2]),n:offset(basis,n[0],n[1],n[2])
   })));
   for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
     const n=(i+1)%lon,a=rings[j],b=rings[j+1];
     if(j===0)emit(color,finish,[a[i].p,b[n].p,b[i].p],[a[i].n,b[n].n,b[i].n]);
     else if(j===lat-1)emit(color,finish,[a[i].p,a[n].p,b[i].p],[a[i].n,a[n].n,b[i].n]);
     else quadSmooth(color,finish,a[i],a[n],b[n],b[i]);
   }
 }
 function stem(a,b,ra,rb,c,side=8,finish='metal',closed=true){
   const axis=unit(sub(b,a),up),u=unit(cross(axis,Math.abs(axis[1])>.86?[1,0,0]:up),p.f),v=cross(axis,u);
   const tp=Array.from({length:side},(_,i)=>add(mul(u,Math.cos(i*2*Math.PI/side)),mul(v,Math.sin(i*2*Math.PI/side))));
   const beveled=mul(axis,(ra-rb)/Math.max(.001,length(sub(b,a))));
   const reverse=mul(axis,-1);
   for(let i=0;i<side;i++){
     const j=(i+1)%side,g=tp[i],h=tp[j];
     const pa=add(a,mul(g,ra)),qa=add(a,mul(h,ra)),pb=add(b,mul(g,rb)),qb=add(b,mul(h,rb));
     const gn=unit(add(g,beveled)),hn=unit(add(h,beveled));
     quadSmooth(c,finish,{p:pa,n:gn},{p:qa,n:hn},{p:qb,n:hn},{p:pb,n:gn});
     if(closed){emit(c,finish,[a,pa,qa],[reverse,reverse,reverse]);emit(c,finish,[b,pb,qb],[axis,axis,axis]);}
   }
 }
 function skin(frame,profile,radius,fill,accent,{lat=11,lon=18,finish='ceramic',zone,glaze}={}){
   const {rings,sample}=loftMesh(profile,radius,lat,lon);
   const zero=[[0,0,0],...frame.slice(1)];
   const place=({p,n},lift=0)=>({p:offset(frame,...add(p,mul(n,lift))),n:offset(zero,...n)});
   const rows=rings.map(r=>r.map(v=>place(v)));
   for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
     const n=(i+1)%lon,a=rows[j],b=rows[j+1];
     const y=-Math.cos((j+.5)*Math.PI/lat),angle=2*Math.PI*(i+.5)/lon;
     const tint=zone?.(y,angle)??0,c=tint?mix(fill,accent,tint):fill;
     if(j===0)emit(c,finish,[a[i].p,b[n].p,b[i].p],[a[i].n,b[n].n,b[i].n]);
     else if(j===lat-1)emit(c,finish,[a[i].p,a[n].p,b[i].p],[a[i].n,a[n].n,b[i].n]);
     else quadSmooth(c,finish,a[i],a[n],b[n],b[i]);
   }
   if(glaze){
     const surface=(x,v,lift=.004)=>{
       const edge=Math.abs(x)**6,lo=glaze.lower+.25*edge,hi=glaze.upper-.20*edge;
       return place(sample(lo+(hi-lo)*(v+1)*.5,Math.PI/2+glaze.wrap*x),lift);
     };
     const rows=Array.from({length:27},(_,i)=>Array.from({length:15},(_,j)=>surface(i/13-1,j/7-1)));
     for(let i=1;i<rows.length;i++)for(let j=1;j<15;j++){
       const a=rows[i-1],b=rows[i];
       const bezel=i===1||i===26||j===1||j===14;
       quadSmooth(bezel?glaze.rim:glaze.color,bezel?'matte':'visor',a[j-1],a[j],b[j],b[j-1]);
     }
     for(let dotIndex=0;dotIndex<3;dotIndex++){
       const x=(dotIndex-1)*.059,v=-.665,r=.013;
       quadSmooth(dotIndex===0?[.105,.255,.28]:[.052,.098,.12],'matte',
         surface(x-r,v-r,.0055),surface(x-r,v+r,.0055),surface(x+r,v+r,.0055),surface(x+r,v-r,.0055));
     }
     for(const stroke of glaze.face.strokes){
       const rows=stroke.map(pair=>pair.map(([x,v])=>surface(x*.85,v*.68+.01,.0058)));
       for(let i=1;i<rows.length;i++){
         const a=rows[i-1],b=rows[i];
         quadSmooth(armor?mix(glaze.color,glaze.face.color,.13):glaze.face.color,'emissive',a[0],a[1],b[1],b[0]);
       }
     }
   }
   return sample;
 }
 // A skin runs over the joint itself rather than ending each shell at a
 // sphere. Transport the same ring through the bend, and derive normals
 // across adjacent sections so even joint highlights are continuous.
 function flowingSkin(rows,color,shadow,{facets=16,hint=p.torsoSide,finish='ceramic',material,subdivide=1,axialRoll=0,curved=false,cloth,opening}={}){
   if(subdivide>1){
     const positions=rows;
     rows=positions.flatMap((row,i)=>{
       if(i===positions.length-1)return [row];
       const next=positions[i+1];
       return Array.from({length:subdivide},(_,v)=>{
         const s=v/subdivide;
         if(!curved)return [lerp(row[0],next[0],s),...row.slice(1).map((w,j)=>w+(next[j+1]-w)*s)];
         const before=positions[Math.max(0,i-1)],after=positions[Math.min(positions.length-1,i+2)];
         const h=s*s*(3-2*s),k=s*(1-s)*(1-s),m=-s*s*(1-s);
         const cubic=(a,b,c,d)=>b+(c-b)*h+.39*((c-a)*k+(d-b)*m);
         return [row[0].map((w,j)=>cubic(before[0][j],w,next[0][j],after[0][j])),
           ...row.slice(1).map((w,j)=>Math.max(.0005,cubic(before[j+1],w,next[j+1],after[j+1])))];
       });
     });
   }
   const tangents=rows.map(([o],i)=>unit(sub(rows[Math.min(rows.length-1,i+1)][0],rows[Math.max(0,i-1)][0]),p.torsoUp));
   let x=unit(reject(hint,tangents[0]),unit(cross(tangents[0],p.f),p.xAxis));
   const rings=rows.map(([o,width,depth],i)=>{
     const v=tangents[i];
     if(i){
       const carry=unit(reject(transport(x,tangents[i-1],v),v),x);
       const change=axialRoll*(smooth(4,11,i/subdivide)-smooth(4,11,(i-1)/subdivide));
       x=change?twist(carry,v,change):carry;
     }
     const z=unit(cross(v,x),p.torsoFront);
     return Array.from({length:facets},(_,j)=>{
       const a=j*2*Math.PI/facets,c=Math.cos(a),q=Math.sin(a);
       const radial=add(mul(x,c),mul(z,q));
       const cut=cloth?.(i/subdivide,radial,a)??0;
       return {p:add(o,add(mul(x,c*(width+cut)),mul(z,q*(depth+cut)))),
         n:unit(add(mul(x,c/width),mul(z,q/depth))),radial,cut};
     });
   });
   for(let i=0;i<rings.length;i++)for(let j=0;j<facets;j++){
     const a=rings[i][j],k=(j+1)%facets,l=(j+facets-1)%facets;
     const n=unit(cross(sub(rings[i][k].p,rings[i][l].p),sub(rings[Math.min(i+1,rings.length-1)][j].p,rings[Math.max(0,i-1)][j].p)),a.n);
     if(dot(a.n,n)>.19)a.n=n;
   }
   for(let i=1;i<rings.length;i++)for(let j=0;j<facets;j++){
     const k=(j+1)%facets,l=(j+facets-1)%facets,a=rings[i-1],b=rings[i];
     if(opening?.(i,j))continue;
     const seam=(rows[i-1][3]+rows[i][3])*.5;
     const tone=seam*(.72+.28*Math.sin((j+.5)*2*Math.PI/facets)**2);
     const [pigment,surface]=material?.((i-.5)/subdivide,unit(add(a[j].radial,a[k].radial)),tone)??[mix(color,shadow,tone),finish];
     const crease=(a[j].cut+a[k].cut+b[j].cut+b[k].cut)*.25;
     const dye=crease<0?mul(pigment,1+Math.max(-.075,crease*9)):pigment;
     quadSmooth(dye,surface,a[j],a[k],b[k],b[j]);

   }
   return {rim:rings[0],next:rings[1],rings};
 }
 // Apply an inset panel to the actual triangulated suit. Its coordinates
 // are relative to the transported skin, not the camera or world up.
 // This keeps the panel moving with the fabric and away from the sockets.
 function fittedPanel(rings,direction,outline,paint,lift=.0018,bias=0,solid=false){
   const count=rings[0].length,ref=rings[Math.round((outline[0][0]+outline.at(-1)[0])*.5)];
   const centre=(typeof direction==='number'?direction:
     ref.reduce((best,q,i)=>dot(q.radial,direction)>dot(ref[best].radial,direction)?i:best,0))+bias;
   const cols=Math.max(4,Math.ceil(Math.max(...outline.map(([,w])=>w))*2.4));
   const point=(row,col)=>{
     const i=Math.min(rings.length-2,Math.floor(row)),n=Math.floor(col),j=((n%count)+count)%count;
     const k=(j+1)%count,v=row-i,u=col-n,a=rings[i],b=rings[i+1];
     const [q,r,f]=u>=v?[a[j],a[k],b[k]]:[a[j],b[k],b[j]];
     const [h,m,l]=u>=v?[1-u,u-v,v]:[1-v,u,v-u];
     const normal=unit(add(mul(q.n,h),add(mul(r.n,m),mul(f.n,l))));
     return {p:add(add(mul(q.p,h),add(mul(r.p,m),mul(f.p,l))),mul(normal,lift)),n:normal};
   };
   const rows=[];
   const widthSlope=i=>{
     if(i===0||i===outline.length-1)return 0;
     const [q,w]=outline[i],[p,v]=outline[i-1],[r,z]=outline[i+1];
     const m=(w-v)/(q-p),n=(z-w)/(r-q);
     return m*n>0?2*m*n/(m+n):0;
   };
   for(let j=1;j<outline.length;j++){
     const [r0,w0,c0=0]=outline[j-1],[r1,w1,c1=0]=outline[j];
     const steps=Math.ceil((r1-r0)*2.5),d=r1-r0;
     // Interpolate the outline's radius with shared tangents. Hard
     // changes in width made its silhouette look cut from flat card.
     const m=widthSlope(j-1)*d,n=widthSlope(j)*d;
     for(let q=0;q<steps;q++){
       const t=q/steps,k=1-t;
       const width=w0+(w1-w0)*t*t*(3-2*t)+m*t*k*k-n*t*t*k;
       rows.push([r0+d*t,width,c0+(c1-c0)*t]);
     }
   }
   rows.push(outline.at(-1));
   const mesh=rows.map(([r,width,shift=0])=>Array.from({length:cols+1},(_,i)=>
     point(r,centre+shift+width*(i*2/cols-1))));
   for(let i=1;i<mesh.length;i++)for(let j=0;j<cols;j++){
     const a=mesh[i-1],b=mesh[i];
     const [c,finish]=paint((rows[i-1][0]+rows[i][0])*.5,Math.abs((j+.5)*2/cols-1));
     quadSmooth(c,finish??'matte',a[j],a[j+1],b[j+1],b[j]);
   }
   if(solid){
     // Closed inner cap; only the outer surface needs dense tessellation.
     const edge=[...mesh[0],...mesh.slice(1).map(row=>row[cols]),
       ...mesh.at(-1).slice(0,cols).reverse(),...mesh.slice(1,-1).reverse().map(row=>row[0])];
     const back=edge.map(({p,n})=>({p:sub(p,mul(n,lift+.003)),n:mul(n,-1)}));
     const mid=mesh[Math.floor(mesh.length*.5)][Math.floor(cols*.5)];
     const inside=sub(mid.p,mul(mid.n,lift+.022)),c=paint(outline[0][0],1)[0];
     for(let i=0;i<edge.length;i++){
       const j=(i+1)%edge.length,a=back[i],b=back[j];
       quadSmooth(c,'matte',edge[j],edge[i],a,b);
       emit(c,'matte',[inside,b.p,a.p],[mul(mid.n,-1),b.n,a.n]);
     }
   }
 }
 function panel(frame,pos,sz,c,ch=.28,finish='metal'){
   chamber(offset(frame,...pos),frame[1],frame[2],frame[3],...sz,c,ch,finish);
 }
 function traced(points,r,color,finish='metal'){
   for(let i=1;i<points.length;i++)stem(points[i-1],points[i],r,r,color,5,finish,false);
 }
 const carbon=[.042,.057,.070],obsidian=[.025,.038,.057],alloy=[.65,.74,.79],porcelain=mix(ts.hue,[.88,.94,.96],.10*smooth(.025,.30,Math.max(...ts.hue)));
 const pelvisSide=unit(reject(p.hipLine,p.pelvisUp),p.hipLine);
 const chassis=mix([.029,.038,.049],ts.shadow,.14);
 const trimFor=(hue)=>mix([.019,.025,.032],hue,.14);
 const backing=trimFor(ts.hue),yoke=mix(porcelain,backing,.33);
 // Render-only armor follows the established pose. Keep each plate back
 // from the actual joint so it can't change the club grip or foot plant.
 function armorFrame(a,b,normal){
   const axis=unit(sub(b,a),p.torsoUp),front=unit(reject(normal,axis),p.gaze);
   return [lerp(a,b,.5),unit(cross(axis,front),p.torsoSide),axis,front];
 }
 function armorSleeve(a,b,normal,color,width,depth,coverage=.64){
   const frame=armorFrame(a,b,normal),span=length(sub(b,a));
   stem(a,b,width*.44,width*.39,chassis,10,'rubber',false);
   bubble(frame,[0,.004,.007],[width,span*coverage*.50,depth],color,12,20,.62,'ceramic');
 }
 function pivotCap(center,side,color,r){
   const axis=unit(side,p.torsoSide),upAxis=unit(reject(p.torsoUp,axis),up);
   const frame=[center,axis,upAxis,cross(axis,upAxis)];
   bubble(frame,[r*.57,0,0],[r*.64,r,r],chassis,8,14,.86,'rubber');
   bubble(frame,[r,0,0],[r*.30,r*.76,r*.76],color,8,14,1,'ceramic');
 }

 const fromHip=(h,f=0)=>add(p.hip,add(mul(p.pelvisUp,h),mul(p.hipFront,f)));

 // Sculpt and skin an unbroken taper from the hip insert through the
 // chest and shoulders to the collar. The ribcage follows the six moving
 // spine frames, so the white shell flexes instead of separating.
 const torsoSpine=p.spine.map(([o],i)=>{
   const w=[.127,.122,.115,.118,.128,.145][i],d=[.091,.089,.092,.098,.103,.108][i];
   return [o,w,d,.065];
 });
 const fromChest=(h,f=0)=>add(p.chest,add(mul(p.torsoUp,h),mul(p.torsoFront,f)));
 // The old neck ran all the way to the middle of the helmet and flared
 // out again at the end. When the visor pitched down the last rings
 // emerged through the back as a second shell. Taper into the lower
 // interior instead; the helmet's shape and tracking frame stay intact.
 const neckBase=lerp(p.chest,p.neck,.93),socketAxis=unit(sub(p.head,neckBase),p.torsoUp);
 const neckSocket=add(p.head,mul(socketAxis,-.042));
 const neckTrack=t=>add(lerp(neckBase,neckSocket,t),mul(p.torsoFront,.008*Math.sin(Math.PI*t)));
 const body=[
   [fromHip(.003,-.006),.147,.099,.018],
   ...torsoSpine,
   [fromChest(-.072,.010),.155,.110,.040],[fromChest(-.012,.010),.179,.111,.033],
   [fromChest(.042,.004),.186,.104,.029],[fromChest(.076,-.004),.171,.089,.035],
   [fromChest(.109,-.009),.135,.077,.044],[fromChest(.140,-.006),.082,.054,.06],
   [neckBase,.053,.041,.09],
   [neckTrack(.27),.043,.034,.09],
   [neckTrack(.53),.034,.028,.095],
   [neckTrack(.80),.027,.023,.077],
   [neckSocket,.022,.019,.068],
 ];
 // Fold crests travel on the suit's drape rather than its projected
 // screen coordinate. Under chest/hip twist, diagonal weight gathers
 // beside the waist and under the arm; the collar stays fully fitted.
 const twistLoad=dot(p.hipFront,p.torsoSide),reachLoad=length(sub(p.torsoUp,p.pelvisUp));
 const torsoCloth=(station,radial)=>{
   const fore=dot(radial,p.torsoFront),side=dot(radial,p.torsoSide);
   const waist=smooth(2.2,4.0,station)*(1-smooth(7.7,9.0,station));
   const chest=smooth(7.4,10.6,station)*(1-smooth(11.9,14.4,station));
   const ribShape=.007*chest*(.55*fore*fore+.45*(1-Math.abs(side)));
   const armpit=smooth(8.7,10.15,station)*(1-smooth(11.9,13.3,station))*Math.abs(side)**3;
   const sway=Math.max(-.44,Math.min(.44,twistLoad+.45*reachLoad));
   const folds=Math.sin(2.56*station+1.6*side+5.0*sway*side+.79*fore);
   const loose=(1-Math.max(0,fore)**2)*smooth(.08,.72,Math.abs(side));
   const gustWave=Math.sin(windPhase-1.6*station+2.3*side+.69*fore)*.71+
     .29*Math.sin(2*windPhase-2.95*station-1.7*side);
   const pressure=.46+.54*Math.abs(twistLoad*side);
   return ribShape+waist*((.0038+.0069*Math.abs(sway))*pressure*folds+.0034*loose*windAmount*dot(radial,wind)*gustWave)+
     .0031*armpit*Math.sin(3.05*station-1.8*side+fore);
 };
 const bodyPaint=(y,radial,tone)=>{
     const front=dot(radial,p.torsoFront);
     const upper=smooth(.74,8.05,y+front*.37);
     const sides=smooth(.20,.75,Math.abs(dot(radial,p.torsoSide)));
     const frontShell=mix(porcelain,ts.shadow,tone);
     const shadow=mix(ts.hue,mix(ts.shadow,chassis,.24),.32+.22*sides);
     const ribbed=smooth(2,3.8,y)*(1-smooth(5.4,8.0,y));
     const sideInsert=ribbed*smooth(.28,.92,sides);
     const collar=smooth(12.20,13.50,y);
     const cuff=collar*.72;
     const fabric=mix(backing,mix(ts.hue,backing,.79),.70+.30*Math.cos(y*7));
     if(armor){
       const collarDepth=smooth(11.9,13.2,y);
       const waist=1.-smooth(3.2,5.3,y);
       const joint=Math.max(collarDepth,waist,sideInsert*.9);
       const gasket=mix(backing,chassis,.62+.08*Math.cos(y*7));
       return [mix(mix(frontShell,shadow,sides*.24),gasket,joint),joint>.65?'rubber':'ceramic'];
     }
     return [mix(mix(mix(shadow,frontShell,.84*upper+.09),fabric,.77*sideInsert),backing,cuff),'matte'];
 };
 // The sleeves are sewn to the same torso mesh. Side apertures share
 // actual vertices with the tapered deltoids below, not overlapping caps.
 const socketLow=22,socketHigh=28,socketHalf=3,socketMid=(socketLow+socketHigh)/2;
 const core=nativeArmor?null:flowingSkin(body,porcelain,ts.shadow,{hint:pelvisSide,facets:32,subdivide:3,curved:true,
   opening:(i,j)=>i>socketLow&&i<=socketHigh&&Math.min(Math.abs((j+.5)%16),16-(j+.5)%16)<socketHalf,
   cloth:(station,radial)=>torsoCloth(station+3,radial)*(armor?.22:1),
   material:bodyPaint
 });
 const {rim:hipRim,next:hipAbove,rings:bodyRings}=core??{};
 if(core){
 // Clavicle bridge and chest fairing, with an inset isolation gasket
 // framing the denser ceramic. Anchor every layer to the same material
 // meridian. Picking the nearest radial each pose moved the plate a full
 // skin segment sideways when the torso crossed that radial's midpoint.
 const sternumColumn=bodyRings[0].length/4,napeColumn=sternumColumn*3;
 const ceramic=(r,e)=>[mix(porcelain,yoke,.11+.27*smooth(.77,1,e)+.11*(1-smooth(22,31,r)))];
 fittedPanel(bodyRings,sternumColumn,[[19.9,.48],[21.5,2.1],[24.6,3.8],[27.5,4.4],[30.0,4.12],[32.5,2.28],[33.5,.91]],()=>[backing],.0024,0,true);
 fittedPanel(bodyRings,sternumColumn,[[20.5,.39],[22,1.9],[24.7,3.51],[27.5,4.05],[29.8,3.77],[32.1,2.01],[33.0,.64]],ceramic,.0041,0,true);
 // Sternum charge/status pill and two engraved identification dashes.
 fittedPanel(bodyRings,sternumColumn,[[27.9,.18],[28.45,1.08],[29.35,1.01],[29.7,.28]],()=>[backing],.0053,0,true);
 fittedPanel(bodyRings,sternumColumn,[[28.47,.60],[29.24,.60]],(_,e)=>[armor?backing:mix([.13,.37,.45],[.32,.71,.83],1-e),'emissive'],.0063);
 fittedPanel(bodyRings,sternumColumn,[[25.1,.55],[25.4,.63]],()=>[yoke],.0053,-1.45,true);
 fittedPanel(bodyRings,sternumColumn,[[25.7,.42],[26.0,.50]],()=>[yoke],.0053,-1.60,true);
 fittedPanel(bodyRings,napeColumn,[[19.5,.30],[21,1.7],[26,3.25],[29,3.50],[31.6,1.75],[32.8,.34]],(r,e)=>[mix(backing,yoke,.18+.21*(1-e)+((r>29.7&&r<30.7)?.29:0))],.0024,0,true);
 if(armor){
   // A broad rear shell and two shoulder fairings follow the existing
   // fitted mesh. No new bones, collider or animation constraints.
   fittedPanel(bodyRings,napeColumn,[[16.5,.35],[18.3,2.4],[22,4.4],[26,4.9],[29,4.0],[30.4,1.9]],
     (r,e)=>[mix(porcelain,yoke,.08+.27*smooth(.65,.97,e)+.10*smooth(23,28,r)),'ceramic'],.007,0,true);
 }
 }else{
   // Inset flexible waist/neck connectors under the separate rigid Blender shells.
   const waistLow=fromHip(.035),waistHigh=fromChest(-.145);
   const count=7;
   for(let j=0;j<count;j++){
     const a=lerp(waistLow,waistHigh,j/count),b=lerp(waistLow,waistHigh,(j+1)/count);
     stem(a,b,j%2?.091:.081,j%2?.081:.091,chassis,14,'rubber',false);
   }
   stem(fromChest(.08),neckSocket,.053,.022,chassis,14,'rubber');
 }
 // Sew the single waist ring into both thigh openings. The two sides
 // share the actual crotch edge, so neither pose creates a floating
 // centre insert, exposed thigh cap, or a gap at the hip joint.
 const saddle=core&&Array.from({length:9},(_,i)=>{
   const u=i/8,a=hipRim[24],b=hipRim[8];
   const depth=.101*Math.sin(Math.PI*u)**.86;
   const n=unit(add(mul(p.pelvisUp,-1),mul(p.hipFront,.88*(2*u-1))));
   return i===0?a:i===8?b:{p:add(lerp(a.p,b.p,u),mul(p.pelvisUp,-depth)),n,radial:n};
 });
 function hipBridge(sign,{rim:thigh,next:thighBelow}){
   const rim=Array.from({length:24},(_,j)=>sign>0?
     j<8?hipRim[(32-j)%32]:j<=16?saddle[j-8]:hipRim[24-j]:
     j<=4?saddle[4-j]:j<20?hipRim[28-j]:saddle[28-j]);
   const travel=rim.map((a,j)=>{
     const b=thigh[j],delta=sub(b.p,a.p),span=length(delta);
     const id=hipRim.indexOf(a);
     // Match the exact surface tangent where this bridge meets the
     // waist and thigh. That prevents a rim that looks like boot cuffs.
     const e=id<0?unit(add(mul(pelvisSide,sign*.84),mul(p.pelvisUp,-.54))):unit(sub(a.p,hipAbove[id].p));
     const f=unit(sub(thighBelow[j].p,b.p));
     const chord=unit(delta);
     return [mul(unit(lerp(chord,e,id<0?.45:.76)),span*.97),
       mul(unit(lerp(chord,f,.83)),span*.93)];
   });
   const rows=[rim];
   for(const t of [.18,.38,.60,.81]){
     rows.push(rim.map((a,j)=>{
       const b=thigh[j],out=dot(a.n,pelvisSide),back=Math.max(0,-dot(a.n,p.hipFront));
       const bearing=Math.max(0,out*sign);
       const [m,n]=travel[j],rise=Math.sin(t*Math.PI)**2;
       const contour=add(mul(pelvisSide,sign*rise*.009*bearing),
         mul(p.hipFront,-rise*.031*back*(.50+.50*bearing)));
       const center=add(lerp(a.p,b.p,t*t*(3-2*t)),add(mul(m,t*(1-t)**2),mul(n,-t*t*(1-t))));
       return {p:add(center,contour),n:unit(lerp(a.n,b.n,t))};
     }));
   }
   rows.push(thigh);
   for(let i=1;i<rows.length-1;i++)for(let j=0;j<24;j++){
     const v=rows[i][j],a=rows[i][(j+23)%24],b=rows[i][(j+1)%24];
     const n=unit(cross(sub(b.p,a.p),sub(rows[i+1][j].p,rows[i-1][j].p)),v.n);
     if(dot(v.n,n)>.20)v.n=n;
   }
   for(let i=1;i<rows.length;i++)for(let j=0;j<24;j++){
     const a=rows[i-1],b=rows[i],k=(j+1)%24;
     const radial=unit(add(a[j].n,a[k].n));
     const [pelvisTone]=bodyPaint(0,radial,.017);
     const blend=smooth(.03,.92,(i-.5)/(rows.length-1));
     const pigment=mix(pelvisTone,mix(ls.hue,ls.shadow,.018),blend);
     quadSmooth(pigment,'matte',a[j],a[k],b[k],b[j]);
   }
 }
 if(armor&&!nativeArmor){
   const chestFrame=[p.chest,p.torsoSide,p.torsoUp,p.torsoFront];
   const hipFrame=[p.hip,pelvisSide,p.pelvisUp,p.hipFront];
   bubble(chestFrame,[0,-.045,.014],[.207,.182,.123],backing,12,22,.86,'rubber');
   bubble(chestFrame,[0,-.017,.041],[.199,.150,.121],porcelain,12,24,.82,'ceramic');
   bubble(chestFrame,[0,-.034,-.047],[.184,.142,.094],porcelain,10,22,.77,'ceramic');
   for(const side of [-1,1]){
     bubble(hipFrame,[side*.084,-.014,.016],[.09,.088,.106],porcelain,10,18,.73,'ceramic');
   }
 }
 const headF=[p.head,p.headSide,p.headUp,p.gaze];
 const helmet=makeProfile('short-nape-cowl',cowlProfile);
 const cowlSurface=skin(headF,helmet,.122,hs.hue,hs.shadow,{
   lat:30,lon:48,finish:'ceramic',
   zone:(y,a)=>.20*(1-smooth(-.62,-.29,y))*(.55+.45*Math.abs(Math.cos(a)))*smooth(-.03,.22,Math.sin(a)),
   glaze:{wrap:armor?1.26:1.04,lower:armor?-.52:-.41,upper:armor?.72:.66,rim:[.041,.055,.068],color:[.009,.017,.025],face:screenFace(hs.face)},
 });
 const helmetTrim=state.anime?[.107,.250,.426]:trimFor(hs.hue);
 const placeOnCowl=(phi,y,lift)=>{
   const {p:at,n}=cowlSurface(y,phi);
   const normal=offset([[0,0,0],...headF.slice(1)],...n);
   return {p:add(offset(headF,...at),mul(normal,lift)),n:normal};
 };
 // Floating-point planar decals can vanish through the curved skin in
 // side views. Each little sensor samples the very same helmet loft.
 for(const side of [-1,1]){
   const theta=Math.PI/2+side*1.34;
   const disc=(rx,ry,lift,ink)=>{
     const c=placeOnCowl(theta,.04,lift);
     const ring=Array.from({length:33},(_,i)=>{
       const a=i/32*Math.PI*2;
       return placeOnCowl(theta+rx*Math.cos(a),.04+ry*Math.sin(a),lift);
     });
     for(let i=1;i<ring.length;i++)emit(ink,'matte',[c.p,ring[i-1].p,ring[i].p],[c.n,ring[i-1].n,ring[i].n]);
   };
   disc(.275,.258,.0032,helmetTrim);
   disc(.221,.200,.0044,mix(helmetTrim,hs.hue,.42));
   disc(.132,.120,.0055,state.anime?[.978,.559,.204]:mix(helmetTrim,hs.hue,.26));
   disc(.062,.065,.0063,obsidian);
   for(let i=0;i<3;i++){
     const x=theta+side*(.070+i*.039),y=.005;
     quadSmooth(mix(helmetTrim,hs.hue,.74),'matte',placeOnCowl(x-.006,y,.0068),
       placeOnCowl(x+.006,y,.0068),placeOnCowl(x+.006,y+.034,.0068),placeOnCowl(x-.006,y+.034,.0068));
   }
   const stripe=side*1.67+Math.PI/2;
   for(let j=0;j<10;j++){
     const a=stripe+side*(j/10)*.55,b=stripe+side*((j+1)/10)*.55;
     const y=.42-.15*j/10,n=.42-.15*(j+1)/10;
     quadSmooth(state.anime?[.927,.283,.198]:helmetTrim,'matte',placeOnCowl(a,y,.0019),placeOnCowl(b,n,.0019),placeOnCowl(b,n+.05,.0019),placeOnCowl(a,y+.05,.0019));
   }
 }

 function limbSkin(a,b,c,kind,style,hint,gloved=false,axialRoll=0,shoulderDatum){
   const bend=dot(unit(sub(b,a)),unit(sub(c,b))),flex=smooth(-.93,.42,bend);
   // The skin over a crossing clavicle glides forward around the
   // thorax instead of tracing a straight line through the chest.
   const ax=unit(sub(b,a)),adduct=shoulderDatum?smooth(.14,.72,-dot(ax,shoulderDatum.extent)):0;
   const glide=shoulderDatum?add(mul(shoulderDatum.extent,.053*adduct),mul(shoulderDatum.front,.052*adduct)):up;
   const upper=t=>add(lerp(a,b,t),mul(glide,adduct?(1-smooth(.25,.79,t)):0)),lower=t=>lerp(b,c,t);
   // Smooth the corner but tighten the inner elbow on larger flexions so
   // the surface stays inside the previous sleeve clearance envelope.
   const corner=t=>lerp(lerp(upper(.87),b,t),lerp(b,lower(.14),t),t);
   const leg=kind==='leg',size=leg?1.14:.91;
   const start=leg?.088:.072;
   const rows=[
     [upper(-.20),start*.52,start*.49,.04],[upper(-.03),start*.91,start*.85,.025],
     [upper(.20),.073*size,.065*size,.015],[upper(.50),.060*size,.056*size,.011],
     [upper(.76),.051*size,.044*size,.023],[corner(0),.044*size,.041*size,.058],
     [corner(.38),(.034+.010*flex)*size,(.028+.013*flex)*size,.08],
     [corner(.63),(.033+.011*flex)*size,(.028+.012*flex)*size,.09],
     [corner(1),.044*size,.039*size,.053],[lower(.27),.059*size,.047*size,.011],
     [lower(.49),.050*size,.043*size,.018],[lower(.73),.036*size,.032*size,.025],
     [lower(.91),(leg?.031:.026)*size,(leg?.029:.023)*size,.034],
     [lower(gloved?1.005:1.11),(leg?.029:.024)*size,(leg?.027:.022)*size,.044],
   ];
   if(leg)rows.splice(0,3,[upper(.366),.074,.067,.016]);
   else rows.splice(0,3,[upper(.27),.062-.010*adduct,.054-.007*adduct,.014]);
   const rear=unit(reject(p.xAxis,unit(sub(c,b))),p.torsoFront),inner=mul(p.hipLine,-Math.sign(dot(sub(a,p.hip),p.hipLine)));
   const travel=unit(sub(b,a)),next=unit(sub(c,b)),inside=unit(sub(next,travel),rear);
   const bendLoad=smooth(.03,.89,1-bend);
   const limbCloth=(station,radial,azimuth)=>{
     const pressure=Math.max(0,dot(radial,inside));
     const jointAt=leg?0:1.45;
     const crease=smooth(4.15-jointAt,5.25-jointAt,station)*(1-smooth(7.8-jointAt,9.1-jointAt,station));
     // Fabric shortens at the inner joint and stretches on the outside.
     const loaded=(.0035+.0066*bendLoad)*pressure**2.1;
     const channels=.69*Math.sin(2.43*station+.95*Math.sin(azimuth)+bendLoad*1.1)+
       .31*Math.sin(3.25*station-1.45*Math.sin(azimuth));
     // Tiny moving free tension at upper arm/thigh only: no limp cuffs
     // around the grip and no wind-blown elbows or boot movement.
     const shoulder=smooth(.43,1.66,station)*(1-smooth(3.0,4.1,station));
     const free=Math.max(0,-dot(radial,p.torsoFront));
     const ripple=Math.sin(windPhase-2.04*station+1.33*Math.sin(azimuth));
     return loaded*crease*channels+(leg?.0013:.0021)*shoulder*free*windAmount*dot(radial,wind)*ripple;
   };
   if(shoulderDatum){
     const axis=unit(sub(rows[1][0],rows[0][0]),ax);
     hint=transport(shoulderDatum.front,shoulderDatum.extent,axis);
   }
   return flowingSkin(rows,style.hue,style.shadow,{hint,facets:24,axialRoll,subdivide:2,curved:true,
     cloth:(station,...args)=>limbCloth(station+(leg?2:0),...args)*(armor?.34:1),
     material:(station,radial,tone)=>{
       station+=2;
       const back=-dot(radial,rear),fold=station>4.5&&station<8.5;
       const calf=leg?smooth(.48,.79,dot(radial,inner)):0;
       // Behind each joint a small flex insert absorbs deformation;
       // the visible white plating stays uninterrupted across the front.
       const crease=fold?smooth(leg?.58:.78,.90,back)*smooth(4.5,6.2,station)*(1-smooth(6.7,8.5,station)):0;
       const inset=.44*calf*smooth(.22,.64,back)*smooth(7.8,9.0,station)*(1-smooth(10.0,11.4,station));
       const ratio=Math.max(crease,inset);
       const seam=leg?.045*smooth(5.2,5.9,station)*(1-smooth(6.1,6.8,station))*smooth(-.53,-.19,back):0;
       const lining=mix(chassis,style.shadow,.56);
       const outer=leg?dot(radial,p.hipFront):Math.abs(dot(radial,p.torsoSide));
       const joint=smooth(4.85,5.75,station)*(1-smooth(6.6,7.8,station));
       const stitch=joint*smooth(.09,.59,outer);
       const isolate=armor?Math.max(ratio*.64,joint*(.72+.24*outer)):Math.max(ratio*.64,stitch*.52);
       return [mix(mix(style.hue,style.shadow,tone+seam),lining,isolate),
         (armor?isolate>.54:ratio>.75)?'rubber':'ceramic'];
     }
   });
 }
 function shoulderBridge(sign,arm,{rim:sleeve,next:sleeveNext}){
   const centre=sign>0?0:16,top=sign>0?socketHigh:socketLow,bottom=sign>0?socketLow:socketHigh;
   const front=centre+sign*socketHalf,back=centre-sign*socketHalf;
   const seam=[],use=(y,j)=>{
     const k=(j+32)%32,q=bodyRings[y][k];
     seam.push([q,bodyPaint(y/3,q.radial,.025)[0]]);
   };
   // Start at the chest-facing part of the opening; a consistent phase
   // avoids an index or seam flipping when an elbow crosses the chest.
   for(let j=0;j<3;j++)use(socketMid+sign*j,front);
   for(let j=0;j<6;j++)use(top,front-sign*j);
   for(let j=0;j<6;j++)use(top-sign*j,back);
   for(let j=0;j<6;j++)use(bottom,back+sign*j);
   for(let j=0;j<3;j++)use(bottom+sign*j,front);
   const upper=unit(sub(arm.elbow,arm.shoulder)),extent=mul(p.torsoSide,sign);
   const rows=[seam.map(q=>q[0])];
   for(const t of [.22,.45,.69,.86])rows.push(seam.map(([a],j)=>{
     const b=sleeve[j],travel=sub(b.p,a.p),span=length(travel),axis=unit(travel,upper);
     const away=unit(lerp(extent,axis,.72),axis);
     const forward=unit(lerp(axis,unit(sub(sleeveNext[j].p,b.p),upper),.58),upper);
     // A shallow deltoid dome bridges the opening; the inner shoulder
     // compresses but does not throw an isolated bulge into the armpit.
     const outward=smooth(.40,.92,dot(a.n,extent)),lift=Math.sin(Math.PI*t)*outward*.012;
     const m=mul(away,span*.81),n=mul(forward,span*.79);
     const q=add(lerp(a.p,b.p,t*t*(3-2*t)),add(mul(m,t*(1-t)**2),mul(n,-t*t*(1-t))));
     return {p:add(q,mul(extent,lift)),n:unit(lerp(a.n,b.n,t),a.n)};
   }));
   rows.push(sleeve);
   for(let i=1;i<rows.length-1;i++)for(let j=0;j<24;j++){
     const v=rows[i][j],a=rows[i][(j+23)%24],b=rows[i][(j+1)%24];
     const n=unit(cross(sub(b.p,a.p),sub(rows[i+1][j].p,rows[i-1][j].p)),v.n);
     if(dot(v.n,n)>.2)v.n=n;
   }
   for(let i=1;i<rows.length;i++)for(let j=0;j<24;j++){
     const k=(j+1)%24,a=rows[i-1],b=rows[i];
     const dye=mix(mix(seam[j][1],seam[k][1],.5),mix(as.hue,as.shadow,.016),smooth(.14,.93,(i-.5)/(rows.length-1)));
     quadSmooth(dye,'matte',a[j],a[k],b[k],b[j]);
   }
 }
 const neutralArm=smooth(.025,.30,Math.max(...as.hue));
 const trimArm=mix(as.hue,[.88,.91,.92],.06*neutralArm),handArmor=mix(trimArm,[.91,.92,.92],.035*neutralArm),fingerPads=mix(trimArm,seal,.38);
 const legShell=ls.hue;
 const groundHeight=state.groundHeight??height;
 const footGround=mirror?mirror.ground(groundHeight):groundHeight;
 for(let i=0;i<2;i++){
   const a=p.arms[i], sign=i===0?1:-1;
   if(!nativeArmor){
   const centre=sign>0?0:16,ring=bodyRings[socketMid],upper=bodyRings[socketHigh][centre].p,lower=bodyRings[socketLow][centre].p;
   const front=unit(sub(ring[(centre+sign*socketHalf+32)%32].p,ring[(centre-sign*socketHalf+32)%32].p),p.torsoFront);
   const extent=mul(unit(cross(front,unit(sub(upper,lower))),p.torsoSide),sign);
   suppressMesh=armor;
   const sleeve=limbSkin(a.shoulder,a.elbow,a.wrist,'arm',as,front,!!a.glove,a.skinRoll?.roll??0,{front,extent});
   suppressMesh=false;
   if(!armor)shoulderBridge(sign,a,sleeve);
   // The plate rides the same sleeve vertices through elbow flex and
   // forearm roll, rather than snapping toward the world-facing side.
   const plateColumn=sleeve.rings[0].length*(sign>0?.25:.75);
   const armInset=trimFor(as.hue);
   if(armor){
     const f=armorFrame(a.shoulder,a.elbow,front);
     bubble(f,[sign*.024,-.112,.008],[.098,.089,.092],as.hue,12,20,.89,'ceramic');
     armorSleeve(lerp(a.shoulder,a.elbow,.22),a.elbow,front,as.hue,.075,.069,.72);
     armorSleeve(a.elbow,a.wrist,front,as.hue,.070,.064,.73);
     pivotCap(a.elbow,extent,armInset,.054);
   }

   if(!armor)fittedPanel(sleeve.rings,plateColumn,[[12.5,.34],[14.5,1.6],[16.4,2.3],[18.4,1.95],[20.7,.8]],(r,e)=>
     [mix(as.hue,armInset,Math.max(.25,.78*smooth(.62,.95,e),r>18.8?.76:0))],.0032,0,true);

   }else{
     // Preserve narrow joint coverage under the modeled hardware at extreme bends.
     stem(a.shoulder,a.elbow,.033,.031,chassis,10,'rubber',false);
     stem(a.elbow,a.wrist,.031,.023,chassis,10,'rubber',false);
   }

   if(a.glove){
     const {palmFrame,free=0}=a.glove;
     const visual=p=>handVisualPoint(p,a.wrist,a.hand,palmFrame[3],free);
     const palmBase=visual(a.glove.palmBase),heel=visual(a.glove.heel),knuckles=visual(a.glove.knuckles);
     const fingers=a.glove.fingers.map(f=>f.map((p,i)=>i===4&&!free?p:visual(p)));
     const thumb=a.glove.thumb.map((p,i)=>i===4&&!free?p:visual(p));
     const palmWidth=(1-.27*free)*(1+.40*free);
     const padScale=1+.38*free;
     // A continuous molded glove connects the forearm cuff to the entire
     // knuckle row. Blunt sculpted pads bend around, rather than pointing
     // towards, the handle. No floating balls or shiny individual bars.
     flowingSkin([
       [lerp(a.elbow,a.wrist,.950),.021,.020,.11],
       [lerp(a.elbow,a.wrist,.990),.022,.019,.08],
       [lerp(a.wrist,heel,.22),.023,.018,.06],
       [heel,.027*palmWidth,.014,.025],[palmBase,.034*palmWidth,.017,.01],[visual(palmFrame[0]),.035*palmWidth,.018,.005],
       [knuckles,.036*palmWidth,.012,.02],[lerp(knuckles,fingers[2][1],.46),.029*palmWidth,.009,.12],
     ],handArmor,fingerPads,{hint:palmFrame[2],facets:14});
     for(let j=0;j<fingers.length;j++){
       const points=fingers[j],taper=(j===0?.85:j===3?.94:1)*padScale;
       const start=lerp(points[0],visual(palmFrame[0]),.28);
       flowingSkin([
         [start,.009*taper,.009*taper,.08],
         [points[0],.009*taper,.009*taper,.025],
         [points[1],.0086*taper,.0085*taper,.025],
         [points[2],.0081*taper,.0076*taper,.09],
         [points[3],.0078*taper,.0066*taper,.13],
         [lerp(points[3],points[4],.76),.0072*taper,.0059*taper,.15],
         [points[4],.0042*taper,.0040*taper,.23],
         [add(points[4],mul(unit(sub(points[4],points[3])),.003)),.001,.001,.27],
       ],handArmor,fingerPads,{hint:p.handleAxis,facets:10});
     }
     flowingSkin([
       [lerp(heel,thumb[0],.40),.016,.013,.045],[thumb[0],.0145,.011,.025],
       [thumb[1],.0115,.009,.04],[thumb[2],.010,.0075,.10],[thumb[3],.009,.0068,.15],
       [thumb[4],.007,.005,.16],[add(thumb[4],mul(unit(sub(thumb[4],thumb[3])),.005)),.001,.001,.21],
     ],handArmor,fingerPads,{hint:palmFrame[1],facets:12});
   }else if(p.relaxedHands||state.studio){
     const {frame,fingers,thumb}=relaxedHandPose(p,a,sign);
     const scaled=v=>add(a.wrist,mul(sub(v,a.wrist),HAND_VISUAL_SCALE));
     const shell=[...frame.slice(0,3),mul(frame[3],sign)];
     bubble(shell,[0,.019*HAND_VISUAL_SCALE,0],mul([.025,.032,.0145],HAND_VISUAL_SCALE),handArmor,9,16,.68,'ceramic');
     for(const [base,mid,tip] of fingers.map(f=>f.map(scaled))){
       stem(base,mid,.0097,.0083,handArmor,8,'ceramic',false);
       stem(mid,tip,.0085,.0060,handArmor,8,'ceramic');
     }
     traced(thumb.map(scaled),.0101,handArmor);
   }else{
     const palmAxis=unit(sub(a.wrist,a.elbow));
     const palmFront=unit(reject(p.xAxis,palmAxis),p.clubSide);
     const across=unit(cross(palmFront,palmAxis),p.clubFace);
     const handF=[a.hand,across,palmAxis,palmFront];
     bubble(handF,[0,0,.026],[.023,.031,.015],seal,7,12,.64,'rubber');
     bubble(handF,[0,0,.034],[.0185,.025,.008],trimArm,6,12,.65,'ceramic');
     for(let finger=0;finger<4;finger++){
       const y=-.021+finger*.014,r=.022+(finger===3?-.002:0);
       const knuckle=(theta,radius=r)=>offset(handF,sign*Math.sin(theta)*radius,y,Math.cos(theta)*radius);
       const points=[knuckle(.12,.029),knuckle(.79,.026),knuckle(1.47,.023),knuckle(2.24,.021),knuckle(2.92,.022)];
       for(let q=1;q<points.length;q++)stem(points[q-1],points[q],.0079-q*.0007,.007-q*.0006,q===1?trimArm:darkMetal,6,q===1?'ceramic':'metal',q===points.length-1);
     }
     const thumb=[[0,-.019,.032],[-sign*.020,-.006,.025],[-sign*.026,.016,.015],[-sign*.021,.035,.008]]
       .map(k=>offset(handF,...k));
     traced(thumb,.0075,trimArm);
   }
   const leg=p.legs[i],legRoot=add(leg.hip,add(mul(p.hipLine,-sign*.019),mul(p.pelvisUp,.034)));
   if(!nativeArmor){
   suppressMesh=armor;
   const thigh=limbSkin(legRoot,leg.knee,leg.ankle,'leg',ls,p.hipLine);
   suppressMesh=false;
   if(!armor)hipBridge(sign,thigh);
   else stem(leg.hip,legRoot,.069,.044,chassis,10,'rubber');
   if(armor){
     const outside=mul(pelvisSide,sign);
     armorSleeve(legRoot,leg.knee,p.hipFront,ls.hue,.091,.084,.78);
     armorSleeve(leg.knee,leg.ankle,p.hipFront,ls.hue,.082,.074,.76);
     pivotCap(leg.knee,outside,ls.hue,.073);
     const kneecap=armorFrame(leg.ankle,leg.knee,p.hipFront);
     kneecap[0]=leg.knee;
     bubble(kneecap,[0,-.009,.057],[.059,.063,.029],ls.hue,9,16,.74,'ceramic');
   }

   const shinInset=trimFor(ls.hue);
   if(!armor)fittedPanel(thigh.rings,p.hipFront,[[12.2,.30],[14.0,1.71],[16.0,2.28],[18.0,2.2],[20.8,1.09],[21.3,.52]],(r,e)=>
     [mix(ls.hue,shinInset,Math.max(.30,.87*smooth(.68,.94,e),r>19.65?.75:0))],.0023);

   }else{
     stem(leg.hip,leg.knee,.047,.040,chassis,10,'rubber',false);
     stem(leg.knee,leg.ankle,.042,.032,chassis,10,'rubber',false);
   }

   const rings=robotShoe(leg,footGround),sides=rings[0].length,soleTone=mix(chassis,legShell,.22);
   for(let j=1;j<rings.length;j++)for(let k=0;k<sides;k++){
     const a=rings[j-1],b=rings[j],next=(k+1)%sides;
     const sole=k>=sides/2;
     const welt=k===0||k===sides/2-1;
     const leather=mix(legShell,soleTone,welt?.68:j>6?.15:.26);
     quadSmooth(sole?soleTone:leather,armor?(sole?'rubber':'ceramic'):'matte',a[k],b[k],b[next],a[next]);
   }

 }
 if(state.studio)return;
 robotSurface=false;
 function shapeClub(rig,club,compact=false){
   const family=clubKind(club,state.swingClub),kind=Object.hasOwn(clubHeadShapes,family)?family:'iron',putter=kind==='putter';
   const {bladeUp,bladeF,shaftTip,handleAxis}=rig;
   const head=add(rig.clubHead,mul(bladeF,-.027)),clubF=[head,rig.clubSide,bladeUp,bladeF];
   // Leave only a narrow butt cap above the upper hand instead of
   // a second handle-length projecting behind the wrists.
   const handleTop=clubButt(rig.grip,handleAxis);
   const shade=brandPaint[club?.brandId];
   const badge=shade?[1,3,5].map(i=>parseInt(shade.slice(i,i+2),16)/255):alloy;
   // The steel starts at the same local heel socket in storage and at impact.
   // Narrower ferrules blend the round shaft into each body's heel.
   const m=clubHeadMesh(kind,compact),basis=[[0,0,0],...clubF.slice(1)];
   // A narrow heel is threaded deeper at the body than the broad woods,
   // so its collar still meets the metal rather than hovering behind it.
   const heel=m.metalFace&&!putter?offset(clubF,-.033,.004,-.006):offset(clubF,-.042,.011,-.014);
   stem(heel,lerp(shaftTip,rig.grip,.044),putter?.010:.0105,putter?.007:.0075,
      putter?darkMetal:alloy,compact?9:14,'metal',false);
   stem(handleTop,lerp(shaftTip,rig.grip,.036),putter?.008:.009,.006,[.34,.40,.45],compact?8:12);
   stem(handleTop,add(rig.grip,mul(handleAxis,.126)),.016,.014,seal,compact?7:12,'rubber');
   if(!compact)stem(handleTop,add(handleTop,mul(handleAxis,.013)),.014,.014,[.71,.76,.71],12,'ceramic');
   const place=({p,n})=>({p:offset(clubF,...p),n:offset(basis,...n)});
   const rows=m.rings.map(r=>r.map(place));
   const strike=m.metalFace?alloy:[.46,.56,.61],sole=m.metalFace?mix(alloy,darkMetal,.45):darkMetal;
   const crown=m.metalFace?putter?mix(obsidian,badge,.19):mix(alloy,badge,.13):mix(obsidian,badge,.18);
   const finish=m.metalFace&&!putter?'metal':'lacquer';
   const front=place({p:m.faceCenter,n:m.faceNorm}),rear=place({p:m.rearCenter,n:m.rearNorm});
   for(let i=0;i<m.n;i++){
    const next=(i+1)%m.n,top=Math.sin((i+.5)*Math.PI*2/m.n)>.0;
    for(let j=0;j<rows.length-1;j++){
     const a=rows[j],b=rows[j+1];
     const q=Math.abs(Math.cos((i+.5)*Math.PI*2/m.n));
     const marker=top&&j>=3&&q<.16;
     const back=m.metalFace&&!putter&&!top&&j>=4&&j<7&&q<.66;
     const tone=j<2?strike:j===2?mix(strike,top?crown:sole,.48):
       marker?mix(crown,badge,.70):back?mix(sole,darkMetal,.45):top?crown:sole;
     quadSmooth(tone,j<3?'metal':finish,a[i],b[i],b[next],a[next]);
    }
    const a=rows[0],b=rows.at(-1);
    emit(strike,'metal',[front.p,a[i].p,a[next].p],[front.n,a[i].n,a[next].n]);
    emit(sole,finish,[rear.p,b[next].p,b[i].p],[rear.n,b[next].n,b[i].n]);
   }
   for(const q of m.grooves)face(m.metalFace?darkMetal:seal,...q.map(p=>offset(clubF,...p)),'metal');
 }
 if(state.selectedClub&&!state.hideBag){
   // Static bag output can go to its own buffer. Tools that want the
   // combined robot/bag mesh can continue with the same default callback.
   const drawParkedBag=target=>{
     const prior=arr;arr=target;
     try{
       const bag=bagBasis(state,mirror),at=(...pos)=>offset(bag,...pos);
       const fabric=[.080,.144,.209],trim=[.20,.46,.54],zip=[.35,.42,.45];
       // Reinforced fitted golf bag: fabric shell, ring, molded base, seams,
       // rangefinder pockets, shoulder strap and a two-leg stand.
       stem(at(0,.068,0),at(0,.866,0),.176,.148,fabric,14,'rubber');
       stem(at(0,.024,0),at(0,.087,0),.180,.177,obsidian,14,'rubber');
       stem(at(0,.864,0),at(0,BAG_RIM,0),.153,.151,seal,16,'rubber',false);
       stem(at(0,.849,0),at(0,.876,0),.154,.154,trim,16,'ceramic',false);
       stem(at(0,.875,0),at(0,.886,0),.136,.135,obsidian,16,'rubber');
       for(const crossbar of [-BAG_SLOT_PITCH,0,BAG_SLOT_PITCH]){
        const span=Math.sqrt(.137**2-crossbar*crossbar)-.004;
        stem(at(crossbar,.889,-span),at(crossbar,.889,span),.005,.005,seal,5,'rubber',false);
        stem(at(-span,.889,crossbar),at(span,.889,crossbar),.005,.005,seal,5,'rubber',false);
       }
       for(const direction of [-1,1]){
        panel(bag,[0,.315,.135*direction],[.114,.207,.064],fabric,.54,'rubber');
        panel(bag,[0,.42,.189*direction],[.107,.010,.007],zip,.4);
        panel(bag,[-.061,.42,.198*direction],[.021,.009,.009],alloy,.45);
        panel(bag,[.120*direction,.620,0],[.041,.090,.098],carbon,.45,'rubber');
        stem(at(-.078,.69,.095*direction),at(-.285,.033,.206*direction),.012,.009,carbon,8);
        stem(at(-.285,.032,.206*direction),at(-.285,.011,.206*direction),.018,.022,seal,8,'rubber');
       }
       traced([at(.117,.674,-.07),at(.191,.645,-.04),at(.21,.596,-.01),at(.210,.535,.035),at(.142,.495,.061)],.013,obsidian,'rubber');
       const heldSlot=p.heldSlot;
       for(let i=0;i<bagSlots.length;i++){
        if(i===heldSlot)continue;
        const c=state.bagClubs?.find(c=>c?.slot===bagSlots[i])??starterSlots[i];
        shapeClub(storedClub(bag,i,c),c,true);
       }
     }finally{arr=prior;}
   };
   if(bagDraw)bagDraw(p.heldSlot,drawParkedBag);
   else drawParkedBag(arr);
 }
 if(p.showClub)shapeClub(p,state.selectedClub);
}
