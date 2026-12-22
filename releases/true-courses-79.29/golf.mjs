import {paradeStructureSweep} from './parade-structure-collision.mjs';
import {cityBlockSweep,cityWallRebound} from './city-collision.mjs';
import {makeStoneSweep,reboundFromStone} from './rough-stones.mjs';
import {courseBotany,decorationLie} from './course-botany.mjs';
import {shotNoiseSeed,SHOT_OUTCOME_COUNT} from './shot-outcomes.mjs';
import {surface,height,pin,tee,bounds,currentHole,currentCourse,OLD_COURSE_ID} from './course.mjs';
import {landscapeProfile,surveyTreeCollision} from './course-landscape.mjs';
import {pacificTreeCollision} from './pebble-world.mjs';
import {makeTreeSweep,reboundFromTrunk,respondToCrown} from './shot-tree-contact.mjs';
import {oldCourseTreeCollision} from './old-course-trees.mjs';
import {starterClubs} from './equipment.mjs';
import {dryRollingResistance,rollingResistance,shotBackspinRimSpeed,turfImpact,fairwayRollSlopeBoost} from './turf-contact.mjs';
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
// A modest extra recovery cost without changing launch or turf contact.
const recoveryLie={rough:[.95,1.08],heavy:[.93,1.10],sand:[.93,1.12]};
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
 const recovery=liePenalty?recoveryLie[lie]:null;
 if(recovery){reach*=recovery[0];spread*=recovery[1];}
 return {carry:reach,spread,launch};
}
function carryFor(club,skills,curve,factor,lie){
 // Lift zero-skill carry by 25% without inflating the fully trained
 // ceiling. The bonus tapers as Power is earned; putting is unchanged.
 const power=clamp(skills.power/200,0,1);
 const baseline=(lie==='tee'?.705:.61)*1.25,ceiling=lie==='tee'?1.10:1;
 const reach=baseline+(ceiling-baseline)*power;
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
const ballHeightOffset=MOTION_BALL_RADIUS-PHYSICAL_BALL_RADIUS,obstacleIndexes=new Map();
function activeObstacleSweep(){
 const h=currentHole,shape=currentCourse.holes[h.number-1];
 let index=obstacleIndexes.get(shape);
 if(obstacleIndexes.has(shape))obstacleIndexes.delete(shape);
 else if(h.cityBlocks?.length){
   const masonry=cityBlockSweep(h.cityBlocks,PHYSICAL_BALL_RADIUS);
   const solids=paradeStructureSweep(h,height,PHYSICAL_BALL_RADIUS);
   index=solids?(a,b,limit)=>{const hit=masonry(a,b,limit);return solids(a,b,hit?.t??limit)??hit;}:masonry;
 }else{
   const layout={...h,bounds,tee,pin};
   const model=h.courseId===OLD_COURSE_ID?oldCourseTreeCollision:h.theme==='pacific-coast'?pacificTreeCollision:surveyTreeCollision;
   const tree=makeTreeSweep(model(layout,height),PHYSICAL_BALL_RADIUS);
   const arid=typeof h.scenery==='function'&&h.theme!=='pacific-coast'&&landscapeProfile(h.courseId).code===1;
   const lieAt=arid?(x,z)=>decorationLie(surface(x,z),h.mappedAt(x,z),true):surface;
   const stone=makeStoneSweep(lieAt,height,courseBotany(h.courseId).stone,PHYSICAL_BALL_RADIUS,true);
   const structures=paradeStructureSweep(h,height,PHYSICAL_BALL_RADIUS);
   index=(a,b,limit,passed)=>{
     const treeHit=tree?.(a,b,limit,passed);
     const terrainHit=stone(a,b,treeHit?.t??limit)??treeHit;
     return structures?.(a,b,terrainHit?.t??limit)??terrainHit;
   };
 }
 // Server lobbies can rotate through hundreds of holes. Don't retain a
 // spatial index for every forest after a hole has gone out of rotation.
 obstacleIndexes.set(shape,index);
 if(obstacleIndexes.size>12)obstacleIndexes.delete(obstacleIndexes.keys().next().value);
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
function strikeDispersion(club,skills,dist,range,lieSpread){
 const air=club.loft>0;
 const mastery=clamp(skills.control/200,0,1);
 const scatter=(1-mastery)**1.55;
 const longFactor=club.carry>170?1:club.carry>80?.87:.66;
 const shortPutt=clamp((dist-.42)/.55,0,1);
 // Skill reduces execution error, not the distance the planner lets you aim.
 const lateral=air?Math.min(26,dist*(.012+.103*scatter)*longFactor*lieSpread):dist*(.0012+.017*scatter)*shortPutt;
 const length=air?Math.min(16,dist*(.010+.057*scatter)*longFactor*lieSpread):dist*(.006+.056*scatter)*shortPutt;
 // A shot at maximum reach adds effort scatter. The reference comparison
 // uses the same full-effort rule as the in-round forecast.
 const effort=clamp(dist/range,0,1);
 const effortSpread=air?.84+.16*effort+.42*clamp((effort-.8)/.2,0,1)**2:1;
 const spread=(club.forgiveness??1)*effortSpread;
 return {lateral,length,spread,effort};
}
function strikeRandom(noise,n){
 const f=Math.sin((noise+n)*12.9898)*43758.5453;
 return (f-Math.floor(f))*2-1;
}
const rangeDraws=Array.from({length:SHOT_OUTCOME_COUNT},(_,i)=>{
 const noise=shotNoiseSeed(0,i);
 return [strikeRandom(noise,1),strikeRandom(noise,2)];
});

/** Full reach and idealized outer aim ring on flat ground: dry, calm,
 * straight and neutral spin/pace. No hazards, roll after landing or slope.
 * On a flat green, neutral-pace maximum putt is the planned roll distance. */
export function clubRangeReference(club,skills){
 const lie=!club.loft?'green':club.kind==='driver'?'tee':'fairway';
 const profile=clubLieProfile(club,lie);
 const distance=carryFor(club,skills,0,profile.carry,lie);
 const {lateral,length,spread}=strikeDispersion(club,skills,distance,distance,profile.spread);
 let radius=0;
 for(const [side,forward] of rangeDraws){
  radius=Math.max(radius,Math.hypot(side*lateral*spread,forward*length*spread));
 }
 return {distance,radius,lie};
}
export function simulate({from,target,club,spin,curve,skills,weather,seed=0,outcomeIndex,pace=1,rimCapture=true,liePenalty=true},{summaryOnly=false}={}){
 const frames=[],events=[],obstacleSweep=clearCupTap(from,target,club)?null:activeObstacleSweep(),crownContacts=new Set();
 const noise=shotNoiseSeed(seed,outcomeIndex);
 const rand=n=>strikeRandom(noise,n);
 const air=club.loft>0, wet=clamp(weather.wet??0,0,1);
 const startLie=surface(...from),strike=clubLieProfile(club,startLie,liePenalty);
 const range=carryFor(club,skills,curve,strike.carry,startLie);
 const aimed=limitTarget(from,target,range);
 const dist=Math.hypot(aimed[0]-from[0],aimed[1]-from[1]);
 const ux=dist?(aimed[0]-from[0])/dist:0,uz=dist?(aimed[1]-from[1])/dist:0;
 const loftClub=club.carry>170?'long':club.carry>80?'mid':'short';
 const greenPutt=!air&&startLie==='green';
 const cupSpeedLimit=greenPutt?1.64:CUP_SPEED_LIMIT;
 const {lateral,length,spread,effort}=strikeDispersion(club,skills,dist,range,strike.spread);
 const missSide=noise?rand(1)*lateral*spread:0,missLength=noise?rand(2)*length*spread:0;
 const actual=[aimed[0]+missSide*uz+missLength*ux,
               aimed[1]-missSide*ux+missLength*uz];
 const curveSkill=clamp(skills.curve/200,0,1);
 const shaped=(air?curve*(.65+.35*curveSkill)+(noise?rand(3)*Math.abs(curve)*.20*(1-curveSkill):0):0)*(club.workability??1);
 const spinApplied=air?clamp(spin/100*(club.spinResponse??1),-1,1)*(.36+.64*clamp(skills.spin/200,0,1)):0;
 const runProfile=air?clamp((club.roll??1)/(clubRun.get(club.slot)||clubs.find(c=>c.name===club.name)?.roll||club.roll||1),.68,1.35):1;
 let x=from[0],z=from[1],y=groundY(x,z),vx=0,vz=0,vy=0,safe=from.slice(),result='stopped',landing=from.slice(),hop=0,firstTouchdown=false;
 let time=0,rimSpin=air?shotBackspinRimSpeed(loftClub,effort,spinApplied):0;
 let frameCount=0,lastX=x,lastZ=z,touched=false;
 const push=(phase,span=1)=>{
   if(frameCount++)time+=Math.max(.0001,span);
   if(summaryOnly){lastX=x;lastZ=z;if(phase==='contact')touched=true;}
   else frames.push({x,y,z,phase,time});
 };
 const record=(kind,speed,lie,frame=frames.length-1)=>{if(!summaryOnly)events.push({kind,speed,surface:lie,frame});};
 function finish(){
   if(summaryOnly){const end=[lastX,lastZ];return {landing:touched?landing:end,end,result};}
   return {frames,events,landing,end:result==='holed'?pin.slice():result==='water'||result==='out'?safe:[x,z],result,dispersion:{lateral:lateral*spread,longitudinal:length*spread}};
 }
 function hazard(lie,speed){
   if(lie!=='water'&&lie!=='out')return false;
   result=lie;record(lie,speed,lie);
   return true;
 }
 function hitObstacle(hit,a,b,velocity,phase){
   const {t,normal,id,kind='trunk'}=hit,crown=kind==='crown',rubber=kind==='rubber',stone=rubber||kind==='stone',building=kind==='building';
   // Bark rebounds from the struck side. Leaf contact starts at the
   // entry point and is remembered so it can't restart on every frame.
   [x,y,z]=a.map((v,i)=>v+(b[i]-v)*t+(crown?0:normal[i]*.001));
   if(crown){
     crownContacts.add(id);
     [vx,vy,vz]=respondToCrown(velocity,normal,hit.resistance);
   }else if(rubber){
     // The pinball rails and bumpers retain lateral roll for bank shots.
     const into=Math.min(0,velocity.reduce((sum,v,i)=>sum+v*normal[i],0));
     [vx,vy,vz]=velocity.map((v,i)=>(v-into*normal[i])*.93-into*normal[i]*.78);
   }else [vx,vy,vz]=(building?cityWallRebound:stone?reboundFromStone:reboundFromTrunk)(velocity,normal);
   if(phase==='roll'&&(!stone||vy<.15)){y=groundY(x,z);vy=0;}
   push(phase==='roll'&&vy>0?'bounce':phase,t);
   record(building?'building':stone?'stone':'tree',Math.hypot(...velocity)*(crown?.55:1),surface(x,z));
   if(!summaryOnly)Object.assign(events.at(-1),building?{buildingId:id,contact:kind}:stone?{stoneId:id,contact:kind}:{treeId:id,contact:kind});
 }
 function tryObstacle(a,b,velocity,phase,limit=1){
   if(!obstacleSweep)return false;
   const hit=obstacleSweep([a[0],a[1]-ballHeightOffset,a[2]],[b[0],b[1]-ballHeightOffset,b[2]],limit,phase==='roll'?null:crownContacts);
   if(!hit)return false;
   hitObstacle(hit,a,b,velocity,phase);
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
   const impact=Math.max(0,-entry);
   record('impact',impact,lie);
   const tx=vx-nx*entry,ty=vy-ny*entry,tz=vz-nz*entry,speed=Math.hypot(tx,ty,tz);
   const response=turfImpact({lie,normalSpeed:impact,tangentSpeed:speed,backspin:rimSpin,wet,hop,runProfile,clippedTee});
   const tangent=speed?response.tangent/speed:0,rebound=response.normal;
   if(rebound)hop++;
   vx=tx*tangent+nx*rebound;vz=tz*tangent+nz*rebound;vy=ty*tangent+ny*rebound;
   rimSpin=response.tangent<0?-response.spinAfter:response.spinAfter;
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
   const easeDenominator=-Math.expm1(-drag);
   const dx=actual[0]-ax0,dz=actual[1]-az0,length=Math.hypot(dx,dz)||1;
   const cx=dz/length,cz=dx/length;
   function flightAt(t){
     const u=-Math.expm1(-t*drag)/easeDenominator,v=t*t;
     const k=4*u*(1-u)*length*shaped/260;
     const px=ax0+dx*u+cx*k,pz=az0+dz*u-cz*k;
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
     if(tryObstacle(a,b,[(x-ax)*MOTION_FPS,(y-ay)*MOTION_FPS,(z-az)*MOTION_FPS],'air',groundT)){
       // Follow the measured outgoing path rather than continuing the
       // original loft arc beyond an obstacle.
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
   const drag=dryRollingResistance(startLie);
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
 let airborne=hop>0||firstTouchdown,rollLie;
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
     if(tryObstacle(a,b,[vx*Math.sqrt(drag),vy-G*DT*.5,vz*Math.sqrt(drag)],firstTouchdown?'air':'bounce',span))continue;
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
   const lie=rollLie??surface(x,z);
   const [gx,gz]=grade(x,z),slope=ROLL_GRAVITY/(1+gx*gx+gz*gz);
   const baseAx=-gx*slope,baseAz=-gz*slope,boost=fairwayRollSlopeBoost(lie,baseAx,baseAz);
   const ax=baseAx*boost,az=baseAz*boost,base=rollingResistance(lie,0,wet);
   if(speed<REST_SPEED&&Math.hypot(ax,az)<=base*1.03){vx=vz=0;break;}
   const drag=air?rollingResistance(lie,speed,wet,true,runProfile):base;
   // A real slope can break or even roll a slowing ball back, but rolling
   // resistance is always opposed to travel; it never reverses the ball.
   const wx=vx+ax*DT,wz=vz+az*DT,forced=Math.hypot(wx,wz);
   const f=forced?Math.max(0,1-drag*DT/forced):0;
   const nx=wx*f,nz=wz*f;
   const x1=x+(vx+nx)*DT*.5,z1=z+(vz+nz)*DT*.5,y1=groundY(x1,z1);
   if(obstacleSweep){
     if(tryObstacle([x,y,z],[x1,y1,z1],[(vx+nx)*.5,0,(vz+nz)*.5],'roll')){
       const next=surface(x,z);
       if(hazard(next,speed))return finish();
       safe=[x,z];
       rollLie=undefined;
       if(vy>0)airborne=true;
       continue;
     }
   }
   x=x1;z=z1;y=y1;
   const next=rollLie=surface(x,z);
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
