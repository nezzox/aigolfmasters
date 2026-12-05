import {shotNoiseSeed} from './shot-outcomes.mjs';
import {surface,height,pin,tee,bounds,currentHole,currentCourse,OLD_COURSE_ID} from './course.mjs';
import {surveyTreeCollision} from './course-landscape.mjs';
import {pacificTreeCollision} from './pebble-world.mjs';
import {makeTreeSweep,reboundFromTrunk,respondToCrown} from './shot-tree-contact.mjs';
import {oldCourseTreeCollision} from './old-course-trees.mjs';
import {starterClubs} from './equipment.mjs';
export const clubs=[
 {name:'Driver',carry:231,roll:23,loft:20},{name:'5-iron',carry:169,roll:12,loft:25},
 {name:'Pitching wedge',carry:105,roll:6,loft:28},{name:'Sand wedge',carry:65,roll:3.2,loft:25},
 {name:'Putter',carry:24,roll:0,loft:0},
];
export const skillNames=['power','control','curve','spin'];
export const validBuild=s=>skillNames.every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=200)&&skillNames.reduce((n,k)=>n+s[k],0)===50;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const legacyRanges={tee:1,fairway:.97,green:.92,rough:.82,heavy:.63,gravel:.90};
const legacySpread={tee:1,fairway:1,green:1,rough:1.35,heavy:1.68,sand:1.60,gravel:1.23};
// Relative carry, execution error and launch from a non-ideal lie. The
// driver is designed for a teed ball. Off the deck it can still be hit, but
// losing launch and control makes a fairway wood the realistic long option.
const lieByFamily={
 driver:{fairway:[.55,1.85,.56],green:[.35,2.05,.44],rough:[.33,2.30,.42],heavy:[.18,2.70,.30],gravel:[.36,2.20,.46],sand:[.13,2.80,.28]},
 wood:{green:[.72,1.36,.74],rough:[.69,1.55,.85],heavy:[.43,1.95,.68],gravel:[.78,1.41,.84],sand:[.29,1.95,.62]},
 hybrid:{green:[.82,1.18,.87],rough:[.83,1.25,.95],heavy:[.62,1.55,.86],gravel:[.86,1.23,.90],sand:[.47,1.59,.83]},
 iron:{green:[.87,1.10,.96],sand:[.51,1.63,.88]},
 wedge:{rough:[.87,1.26,.98],heavy:[.72,1.52,.93],sand:[.62,1.45,.91]},
};
const puttingRange={tee:.70,fairway:.70,green:1,rough:.31,heavy:.13,gravel:.56,sand:.13};
const sandWedge=c=>c.slot==='wedge-sw'||c.name==='Sand wedge';
function clubFamily(club){
 if(club.slot==='driver'||club.kind==='driver'||club.name==='Driver')return 'driver';
 if(club.kind)return club.kind;
 if(sandWedge(club)||club.name==='Pitching wedge')return 'wedge';
 if(club.name==='5-iron')return 'iron';
 return '';
}
export function clubLieProfile(club,lie,liePenalty=true){
 if(!club.loft)return {carry:liePenalty?(puttingRange[lie]??.36):lie==='green'?1:.7,spread:1,launch:1};
 const carry=legacyRanges[lie]??(lie==='sand'?(sandWedge(club)?.78:.50):.69);
 const legacy=[carry,legacySpread[lie]??1.4,1];
 let [reach,spread,launch]=liePenalty?(lieByFamily[clubFamily(club)]?.[lie]??legacy):legacy;
 if(lie==='sand'){
   if(liePenalty&&clubFamily(club)==='wedge'){
     if(sandWedge(club))reach=.81;
     else if(club.slot==='wedge-lw')reach=.77;
     else if(club.slot==='wedge-gw')reach=.69;
   }
   reach*=club.bunkerRecovery??1;
 }
 return {carry:reach,spread,launch};
}
function carryFor(club,skills,curve,factor,lie){
 // More headroom from a tee without changing approach shots, accuracy,
 // lie/shape penalties or the putting curve.
 const power=clamp(skills.power/200,0,1);
 const reach=lie==='tee'?.705+.395*power:.61+.39*power;
 return club.loft?Math.max(3,club.carry*reach*factor*(1-Math.abs(curve)/320)):
   club.carry*(.84+.16*skills.power/200)*factor;
}
export function maxCarry(from,club,skills,_weather,curve=0,liePenalty=true){
 const lie=surface(...from);
 return carryFor(club,skills,curve,clubLieProfile(club,lie,liePenalty).carry,lie);
}
export function limitTarget(from,target,r){
 const d=Math.hypot(target[0]-from[0],target[1]-from[1]),s=d>r?r/d:1;
 return from.map((v,i)=>v+(target[i]-v)*s);
}
export function pathPoint(from,to,curve,t){
 const dx=to[0]-from[0],dz=to[1]-from[1],d=Math.hypot(dx,dz)||1;
 const k=4*t*(1-t)*d*curve/260;
 return [from[0]+dx*t+dz/d*k,from[1]+dz*t-dx/d*k];
}
export const MOTION_FPS=48;
// Render height is intentionally a readability aid; cup physics uses regulation dimensions.
export const MOTION_BALL_RADIUS=.055;
export const CUP_RADIUS=.054;
export const PHYSICAL_BALL_RADIUS=.02135;
const CUP_SPEED_LIMIT=1.45, REST_SPEED=.08, DT=1/MOTION_FPS, G=9.81, ROLL_GRAVITY=G*5/7;
export function cupCaptureRadius(speed,speedLimit=CUP_SPEED_LIMIT){
 const pace=clamp(speed/speedLimit,0,1);
 return (CUP_RADIUS-PHYSICAL_BALL_RADIUS)*Math.sqrt(1-pace*pace);
}
// Grass and sand deform at impact. Normal restitution is separate from
// the frictional impulse and how quickly the surface absorbs a fast skid.
// At putting speeds the low-speed rolling resistance dominates instead.
const turf={
 tee:{rebound:.18,grip:.34,absorb:.13,retain:.35,drag:2.6,skid:.66},
 fairway:{rebound:.18,grip:.34,absorb:.11,retain:.38,drag:2.7,skid:.52},
 green:{rebound:.122,grip:.23,absorb:.11,fastAbsorb:.27,retain:.24,drag:.79,skid:.75},
 rough:{rebound:.077,grip:.47,absorb:.29,retain:.35,drag:4.7,skid:1.05},
 heavy:{rebound:.038,grip:.59,absorb:.44,retain:.27,drag:7.7,skid:1.75},
 sand:{rebound:.026,grip:.64,absorb:.58,retain:.40,drag:10,skid:2.30},
 gravel:{rebound:.35,grip:.16,absorb:.07,retain:.43,drag:1.55,skid:.25},
};
const clubRun=new Map(starterClubs.map(c=>[c.slot,c.roll]));
const frameTime=(frames,i)=>frames[i].time??i;
// Contact can occur partway through a sample. Return a fractional array
// index for rendering/camera/audio without lengthening a shortened step.
export function shotTimelineIndex(frames,time){
 const end=frames.length-1;
 if(end<=0||time<=0)return 0;
 if(time>=frameTime(frames,end))return end;
 let low=0,high=end;
 while(high-low>1){
   const mid=(low+high)>>>1;
   if(frameTime(frames,mid)<=time)low=mid;else high=mid;
 }
 const at=frameTime(frames,low);
 return low+(time-at)/(frameTime(frames,high)-at);
}
const groundY=(x,z)=>height(x,z)+MOTION_BALL_RADIUS;
const ballHeightOffset=MOTION_BALL_RADIUS-PHYSICAL_BALL_RADIUS,treeIndexes=new Map();
function activeTreeSweep(){
 const h=currentHole,shape=currentCourse.holes[h.number-1];
 let index=treeIndexes.get(shape);
 if(treeIndexes.has(shape))treeIndexes.delete(shape);
 else{
   const layout={...h,bounds,tee,pin};
   const model=h.courseId===OLD_COURSE_ID?oldCourseTreeCollision:h.theme==='pacific-coast'?pacificTreeCollision:surveyTreeCollision;
   index=makeTreeSweep(model(layout,height),PHYSICAL_BALL_RADIUS);
 }
 // Server lobbies can rotate through hundreds of holes. Don't retain a
 // spatial index for every forest after a hole has gone out of rotation.
 treeIndexes.set(shape,index);
 if(treeIndexes.size>12)treeIndexes.delete(treeIndexes.keys().next().value);
 return index;
}
function grade(x,z){
 const r=.45; // Read slope across a small contact region of the terrain grid.
 return [(height(x+r,z)-height(x-r,z))/(2*r),(height(x,z+r)-height(x,z-r))/(2*r)];
}
function surfaceContactTime(a,b){
 // Resolve the collision inside the step rather than using the overshot
 // sample's velocity. This stays monotonic over one step into the ground.
 let lo=0,hi=1;
 for(let i=0;i<8;i++){
   const t=(lo+hi)/2,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
   if(a[1]+(b[1]-a[1])*t>groundY(x,z))lo=t;else hi=t;
 }
 return (lo+hi)/2;
}
function segmentNearPin(ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,mag=dx*dx+dz*dz;
 const t=mag?clamp(((pin[0]-ax)*dx+(pin[1]-az)*dz)/mag,0,1):0;
 return [ax+dx*t,az+dz*t];
}
function clearCupTap(from,target,club){
 if(club.loft||Math.hypot(from[0]-pin[0],from[1]-pin[1])>.55||
    Math.hypot(target[0]-from[0],target[1]-from[1])>.72||surface(...from)!=='green')return false;
 // Near-cup tap-ins cannot reach the woodland. Confirm a generous green
 // margin in all directions before avoiding the first-use forest scan.
 for(let k=0;k<8;k++){
   const a=k*Math.PI/4;
   if(surface(pin[0]+1.8*Math.cos(a),pin[1]+1.8*Math.sin(a))!=='green')return false;
 }
 return true;
}
export function simulate({from,target,club,spin,curve,skills,weather,seed=0,outcomeIndex,pace=1,rimCapture=true,liePenalty=true}){
 const frames=[],events=[],treeSweep=clearCupTap(from,target,club)?null:activeTreeSweep(),crownContacts=new Set();
 const noise=shotNoiseSeed(seed,outcomeIndex);
 const rand=n=>{const f=Math.sin((noise+n)*12.9898)*43758.5453;return (f-Math.floor(f))*2-1;};
 const air=club.loft>0, wet=clamp(weather.wet??0,0,1);
 const startLie=surface(...from),strike=clubLieProfile(club,startLie,liePenalty);
 const range=carryFor(club,skills,curve,strike.carry,startLie);
 const aimed=limitTarget(from,target,range);
 const dist=Math.hypot(aimed[0]-from[0],aimed[1]-from[1]);
 const mastery=clamp(skills.control/200,0,1);
 const scatter=(1-mastery)**1.55;
 const ux=dist?(aimed[0]-from[0])/dist:0,uz=dist?(aimed[1]-from[1])/dist:0;
 const loftClub=club.carry>170?'long':club.carry>80?'mid':'short';
 const longFactor={long:1,mid:.87,short:.66}[loftClub];
 const shortPutt=clamp((dist-.42)/.55,0,1);
 const greenPutt=!air&&startLie==='green';
 const cupSpeedLimit=greenPutt?1.64:CUP_SPEED_LIMIT;
 // Skill reduces execution error, not the distance the planner lets you aim.
 const lateral=air?Math.min(26,dist*(.012+.103*scatter)*longFactor*strike.spread):dist*(.0012+.017*scatter)*shortPutt;
 const length=air?Math.min(16,dist*(.010+.057*scatter)*longFactor*strike.spread):dist*(.006+.056*scatter)*shortPutt;
 // Compare the effort against this club’s actual reach from this lie.
 // Pushing a lofted shot to the limit costs more accuracy than clubbing up.
 const effort=clamp(dist/range,0,1);
 const effortSpread=air?.84+.16*effort+.42*clamp((effort-.8)/.2,0,1)**2:1;
 const spread=(club.forgiveness??1)*effortSpread;
 const missSide=noise?rand(1)*lateral*spread:0,missLength=noise?rand(2)*length*spread:0;
 const actual=[aimed[0]+missSide*uz+missLength*ux,
               aimed[1]-missSide*ux+missLength*uz];
 const curveSkill=clamp(skills.curve/200,0,1);
 const shaped=(air?curve*(.65+.35*curveSkill)+(noise?rand(3)*Math.abs(curve)*.20*(1-curveSkill):0):0)*(club.workability??1);
 const spinApplied=air?clamp(spin/100*(club.spinResponse??1),-1,1)*(.36+.64*clamp(skills.spin/200,0,1)):0;
 const runProfile=air?clamp((club.roll??1)/(clubRun.get(club.slot)||clubs.find(c=>c.name===club.name)?.roll||club.roll||1),.68,1.35):1;
 let x=from[0],z=from[1],y=groundY(x,z),vx=0,vz=0,vy=0,safe=from.slice(),result='stopped',landing=from.slice(),hop=0,firstTouchdown=false;
 let time=0,remainingSpin=spinApplied;
 const push=(phase,span=1)=>{
   if(frames.length)time+=Math.max(.0001,span);
   frames.push({x,y,z,phase,time});
 };
 const record=(kind,speed,lie,frame=frames.length-1)=>events.push({kind,speed,surface:lie,frame});
 function finish(){
   return {frames,events,landing,end:result==='holed'?pin.slice():result==='water'||result==='out'?safe:[x,z],result,dispersion:{lateral:lateral*spread,longitudinal:length*spread}};
 }
 function hazard(lie,speed){
   if(lie!=='water'&&lie!=='out')return false;
   result=lie;record(lie,speed,lie);
   return true;
 }
 function hitTree(hit,a,b,velocity,phase){
   const {t,normal,id,kind='trunk'}=hit,crown=kind==='crown';
   // Bark rebounds from the struck side. Leaf contact starts at the
   // entry point and is remembered so it can't restart on every frame.
   [x,y,z]=a.map((v,i)=>v+(b[i]-v)*t+(crown?0:normal[i]*.001));
   if(crown){
     crownContacts.add(id);
     [vx,vy,vz]=respondToCrown(velocity,normal,hit.resistance);
   }else [vx,vy,vz]=reboundFromTrunk(velocity,normal);
   if(phase==='roll'){y=groundY(x,z);vy=0;}
   push(phase,t);
   record('tree',Math.hypot(...velocity)*(crown?.55:1),surface(x,z));
   Object.assign(events.at(-1),{treeId:id,contact:kind});
 }
 function tryTree(a,b,velocity,phase,limit=1){
   if(!treeSweep)return false;
   const hit=treeSweep([a[0],a[1]-ballHeightOffset,a[2]],[b[0],b[1]-ballHeightOffset,b[2]],limit,phase==='roll'?null:crownContacts);
   if(!hit)return false;
   hitTree(hit,a,b,velocity,phase);
   return true;
 }
 function capture(ax,az,speed,settled=false){
   if(speed>=cupSpeedLimit)return false;
   const [cx,cz]=segmentNearPin(ax,az,x,z);
   // A moving ball needs time and clearance to drop; a stopped ball
   // cannot stay suspended once its contact point is inside the rim.
   const radius=settled&&rimCapture?CUP_RADIUS:cupCaptureRadius(speed,cupSpeedLimit);
   const offset=Math.hypot(cx-pin[0],cz-pin[1]);
   if(rimCapture?offset>=radius:offset>radius)return false;
   const startY=groundY(cx,cz),bottom=height(...pin)-.16;
   const step=Math.hypot(x-ax,z-az),span=step?clamp(Math.hypot(cx-ax,cz-az)/step,0,1):1;
   x=cx;z=cz;y=startY;push('cup',span);record('cup',speed,'green');
   for(let j=1;j<=14;j++){
     const t=j/14, lateral=1-(1-t)**3;
     x=cx+(pin[0]-cx)*lateral;z=cz+(pin[1]-cz)*lateral;
     // Time accelerates under gravity, then slows at the bottom of the cup.
     const drop=t*t*(3-2*t);
     y=startY+(bottom-startY)*drop;push('cup');
   }
   result='holed';return true;
 }
 function contact(lie,clippedTee=false){
   const [gx,gz]=grade(x,z),inverseLength=1/Math.hypot(gx,1,gz);
   const nx=-gx*inverseLength,ny=inverseLength,nz=-gz*inverseLength;
   const entry=vx*nx+vy*ny+vz*nz;
   const impact=Math.max(0,-entry),s=turf[lie]??turf.rough;
   record('impact',impact,lie);
   // Remove the normal component, dissipate tangent momentum separately,
   // then reapply a much smaller outgoing normal velocity. Never give
   // the ball a new horizontal speed simply because it starts rolling.
   const tx=vx-nx*entry,ty=vy-ny*entry,tz=vz-nz*entry,speed=Math.hypot(tx,ty,tz);
   const bite=Math.max(.55,1+.94*remainingSpin)*(1+.22*wet);
   // Compact hard ground loses less tangential energy than long grass
   // and soft sand. Spin is consumed by that first mechanical contact.
   const compression=s.absorb+(s.fastAbsorb??0)*clamp((speed-8)/15,0,1);
   const loss=(speed*compression+impact*s.grip)*bite/runProfile;
   // The contact is brief; preserve some tangential momentum even on a
   // steep wedge impact. Soft lies then dissipate it over the first roll.
   const retained=speed?Math.max(s.retain,1-loss/speed):0;
   const tangent=clippedTee?Math.min(retained,.32):retained;
   let rebound=impact*s.rebound*(1-.38*wet)*(1-.14*Math.max(0,remainingSpin));
   const lastHop=clippedTee||rebound<.48||hop>=4;
   if(lastHop)rebound=0;else hop++;
   vx=tx*tangent+nx*rebound;vz=tz*tangent+nz*rebound;vy=ty*tangent+ny*rebound;
   remainingSpin*=.44;
 }
 push(air?'air':'roll');
 if(dist<=1e-8){
   if(startLie==='green'&&capture(x,z,0,true))return finish();
   push('rest');return finish();
 }
 if(air&&dist>.001){
   // Spin models lift during flight as well as grip on first contact.
   const loft=club.loft*Math.min(1,Math.sqrt(dist/club.carry))*(1+.29*spinApplied)*strike.launch;
   const airSteps=Math.max(16,Math.round(Math.sqrt(8*loft/G)*MOTION_FPS));
   const airtime=airSteps/MOTION_FPS;
   const wx=weather.side??0,wz=weather.tail??0;
   // Crosswind and head/tail wind use the same world vector. Drift builds
   // gradually as the airborne ball picks up some movement with the air.
   const drift=airtime*(.17+.12*clamp(loft/24,0,1));
   const localCarry=.048*dist*spinApplied;
   const endpoint=[actual[0]+ux*localCarry+wx*drift,actual[1]+uz*localCarry+wz*drift];
   const y0=y,y1=groundY(...endpoint),ax0=x,az0=z;
   const drag=.44+clamp(dist/club.carry,0,1)*.32;
   const ease=t=>-Math.expm1(-t*drag)/-Math.expm1(-drag);
   function flightAt(t){
     const u=ease(t),v=t*t;
     const [px,pz]=pathPoint([ax0,az0],actual,shaped,u);
     return [px+ux*localCarry*u+wx*drift*v,pz+uz*localCarry*u+wz*drift*v];
   }
   for(let j=1;j<=airSteps;j++){
     const t=j/airSteps,end=j===airSteps;
     const ax=x,az=z,ay=y;
     [x,z]=flightAt(t);
     // A continuous vertical arc with a slightly earlier apex than midflight.
     y=y0*(1-t)+y1*t+4*loft*t*(1-t)*(1.08-.16*t);
     const ly=groundY(x,z);
     const touchesGround=(j>2&&y<=ly)||end;
     const a=[ax,ay,az],b=[x,y,z];
     const groundT=touchesGround&&!end?surfaceContactTime(a,b):1;
     if(tryTree(a,b,[(x-ax)*MOTION_FPS,(y-ay)*MOTION_FPS,(z-az)*MOTION_FPS],'air',groundT)){
       // Follow the measured outgoing path rather than continuing the
       // original loft arc beyond a tree.
       firstTouchdown=true;break;
     }
     if(touchesGround){
       const hitTime=(j-1+groundT)/airSteps;
       [x,z]=flightAt(hitTime);
       const [px,pz]=flightAt(Math.max(0,hitTime-.002));
       const perSec=MOTION_FPS/(airSteps*.002);
       vx=(x-px)*perSec;vz=(z-pz)*perSec;
       vy=(y1-y0+4*loft*((1-2*hitTime)*(1.08-.16*hitTime)-.16*hitTime*(1-hitTime)))*MOTION_FPS/airSteps;
       y=groundY(x,z);landing=[x,z];
       const lie=surface(x,z);
       push('contact',groundT);
       if(hazard(lie,Math.hypot(vx,vy,vz)))return finish();
       // A still-rising strike clipping a step in its own tee loses
       // launch instead of treating the step as a springboard. Ordinary
       // descending impacts and later courseside slopes are unaffected.
       const clippedTee=lie==='tee'&&startLie==='tee'&&vy>0&&time<=MOTION_FPS*.16&&
         Math.hypot(x-from[0],z-from[1])<8;
       safe=[x,z];contact(lie,clippedTee);
       break;
     }
     push('air');
   }
 }else{
   const drag=(turf[startLie]??turf.rough).drag;
   const p=clamp(Number.isFinite(pace)?pace:1,.65,1.35);
   const [dx,dz]=[actual[0]-x,actual[1]-z];
   const nominal=Math.hypot(dx,dz);
   const dirX=nominal?dx/nominal:0,dirZ=nominal?dz/nominal:0;
   let energy=drag*nominal*p;
   // For a genuine tap, compensate only the local grade and enough pace to
   // get through the target. An off-line shot still misses the real cup.
   if(!air&&startLie==='green'&&Math.hypot(x-pin[0],z-pin[1])<=.55&&dist<.72){
     const [gx,gz]=grade(x,z), assist=clamp((.72-dist)/.26,0,1);
     energy+=assist*(Math.max(0,ROLL_GRAVITY*(gx*dirX+gz*dirZ))*nominal*p+drag*.045);
   }
   const speed=Math.sqrt(2*Math.max(0,energy));
   vx=dirX*speed;vz=dirZ*speed;
 }
 let airborne=hop>0||firstTouchdown;
 for(let j=0;j<620;j++){
   const speed=Math.hypot(vx,vz), prevX=x,prevZ=z;
   if(airborne){
     const drag=Math.exp(-.095*DT);
     const nx=x+vx*DT,nz=z+vz*DT,ny=y+vy*DT-G*DT*DT/2;
     const a=[x,y,z],b=[nx,ny,nz];
     const ly=groundY(nx,nz),contacting=ny<=ly;
     // Solve the vertical parabola against the actual sampled terrain,
     // not just a linear average of the two surface elevations.
     let span=1;
     if(contacting){
       let lo=0,hi=1;
       for(let k=0;k<8;k++){
         const t=(lo+hi)/2,h=DT*t;
         if(y+vy*h-G*h*h/2>groundY(x+vx*h,z+vz*h))lo=t;else hi=t;
       }
       span=(lo+hi)/2;
     }
     if(tryTree(a,b,[vx*Math.sqrt(drag),vy-G*DT*.5,vz*Math.sqrt(drag)],firstTouchdown?'air':'bounce',span))continue;
     const dt=DT*span;
     x+=vx*dt;z+=vz*dt;y+=vy*dt-G*dt*dt/2;
     vx*=Math.exp(-.095*dt);vz*=Math.exp(-.095*dt);vy-=G*dt;
     if(!contacting){push(firstTouchdown?'air':'bounce');continue;}
     y=groundY(x,z);
     if(firstTouchdown)landing=[x,z];
     const lie=surface(x,z);push('contact',span);
     if(hazard(lie,Math.hypot(vx,vy,vz)))return finish();
     safe=[x,z];
     const oldHop=hop;contact(lie);firstTouchdown=false;
     airborne=hop>oldHop;
     continue;
   }
   const lie=surface(x,z),s=turf[lie]??turf.rough;
   const [gx,gz]=grade(x,z),slope=ROLL_GRAVITY/(1+gx*gx+gz*gz);
   const ax=-gx*slope,az=-gz*slope,base=s.drag*(1+.27*wet);
   if(speed<REST_SPEED&&Math.hypot(ax,az)<=base*1.03){vx=vz=0;break;}
   const fast=air?s.skid*speed*(1+.065*speed)/runProfile:0;
   const drag=base+(1+.25*wet)*fast*(1+.5*remainingSpin);
   // A real slope can break or even roll a slowing ball back, but rolling
   // resistance is always opposed to travel; it never reverses the ball.
   const wx=vx+ax*DT,wz=vz+az*DT,forced=Math.hypot(wx,wz);
   const f=forced?Math.max(0,1-drag*DT/forced):0;
   const nx=wx*f,nz=wz*f;
   remainingSpin*=Math.exp(-1.35*DT);
   if(treeSweep){
     const x1=x+(vx+nx)*DT*.5,z1=z+(vz+nz)*DT*.5;
     if(tryTree([x,y,z],[x1,groundY(x1,z1),z1],[(vx+nx)*.5,0,(vz+nz)*.5],'roll')){
       const next=surface(x,z);
       if(hazard(next,speed))return finish();
       safe=[x,z];
       continue;
     }
   }
   x+=(vx+nx)*DT*.5;z+=(vz+nz)*DT*.5;y=groundY(x,z);
   const next=surface(x,z);
   if(next==='green'&&capture(prevX,prevZ,speed))return finish();
   push('roll');
   if(hazard(next,speed))return finish();
   safe=[x,z];vx=nx;vz=nz;
 }
 y=groundY(x,z);
 // The rolling catch radius is narrower than the physical cup: don't
 // strand a slowly played ball in the annulus between the two.
 const endSpeed=Math.hypot(vx,vz);
 if(surface(x,z)==='green'&&capture(x,z,!rimCapture||endSpeed<REST_SPEED?0:endSpeed,endSpeed<REST_SPEED))return finish();
 push('rest');
 return finish();
}
