import {surface,height,pin} from './course.mjs';
export const clubs=[
 {name:'Driver',carry:231,roll:23,loft:20},{name:'5-iron',carry:169,roll:12,loft:25},
 {name:'Pitching wedge',carry:105,roll:6,loft:28},{name:'Sand wedge',carry:65,roll:3.2,loft:25},
 {name:'Putter',carry:24,roll:0,loft:0},
];
export const skillNames=['power','control','curve','spin'];
export const validBuild=s=>skillNames.every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=200)&&skillNames.reduce((n,k)=>n+s[k],0)===50;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export function maxCarry(from,club,skills,_weather,curve=0){
 const lie=surface(...from),factor={tee:1,fairway:.97,green:.92,rough:.82,heavy:.63,gravel:.90,sand:(club.name==='Sand wedge'?.78:.50)*(club.bunkerRecovery??1)}[lie]??.69;
 return club.loft?Math.max(3,club.carry*(.61+.39*clamp(skills.power/200,0,1))*factor*(1-Math.abs(curve)/320)):club.carry*(.84+.16*skills.power/200)*(lie==='green'?1:.7);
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
export function cupCaptureRadius(speed){
 const pace=clamp(speed/CUP_SPEED_LIMIT,0,1);
 return (CUP_RADIUS-PHYSICAL_BALL_RADIUS)*Math.sqrt(1-pace*pace);
}
const turf={
 tee:{rebound:.22,drag:2.6,roll:.79},fairway:{rebound:.25,drag:2.7,roll:1},
 green:{rebound:.28,drag:.79,roll:1},rough:{rebound:.15,drag:4.7,roll:.43},
 heavy:{rebound:.07,drag:7.7,roll:.16},sand:{rebound:.045,drag:10,roll:.10},gravel:{rebound:.42,drag:1.55,roll:1.49},
};
const groundY=(x,z)=>height(x,z)+MOTION_BALL_RADIUS;
function grade(x,z){
 const r=.45; // Read slope across a small contact region of the terrain grid.
 return [(height(x+r,z)-height(x-r,z))/(2*r),(height(x,z+r)-height(x,z-r))/(2*r)];
}
function segmentNearPin(ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,mag=dx*dx+dz*dz;
 const t=mag?clamp(((pin[0]-ax)*dx+(pin[1]-az)*dz)/mag,0,1):0;
 return [ax+dx*t,az+dz*t];
}
export function simulate({from,target,club,spin,curve,skills,weather,seed=0,pace=1,rimCapture=true}){
 const frames=[],events=[];
 const rand=n=>{const f=Math.sin((seed+n)*12.9898)*43758.5453;return (f-Math.floor(f))*2-1;};
 const air=club.loft>0, wet=clamp(weather.wet??0,0,1);
 const aimed=limitTarget(from,target,maxCarry(from,club,skills,weather,curve));
 const dist=Math.hypot(aimed[0]-from[0],aimed[1]-from[1]);
 const mastery=clamp(skills.control/200,0,1);
 const scatter=(1-mastery)**1.55;
 const ux=dist?(aimed[0]-from[0])/dist:0,uz=dist?(aimed[1]-from[1])/dist:0;
 const startLie=surface(...from), loftClub=club.carry>170?'long':club.carry>80?'mid':'short';
 const lieFactor={tee:1,fairway:1,green:1,rough:1.35,heavy:1.68,sand:1.60,gravel:1.23}[startLie]??1.4;
 const longFactor={long:1,mid:.87,short:.66}[loftClub];
 const shortPutt=clamp((dist-.42)/.55,0,1);
 // Skill reduces execution error, not the distance the planner lets you aim.
 const lateral=air?Math.min(26,dist*(.012+.103*scatter)*longFactor*lieFactor):dist*(.0012+.021*scatter)*shortPutt;
 const length=air?Math.min(16,dist*(.010+.057*scatter)*longFactor*lieFactor):dist*(.006+.066*scatter)*shortPutt;
 const spread=club.forgiveness??1;
 const missSide=seed?rand(1)*lateral*spread:0,missLength=seed?rand(2)*length*spread:0;
 const actual=[aimed[0]+missSide*uz+missLength*ux,
               aimed[1]-missSide*ux+missLength*uz];
 const curveSkill=clamp(skills.curve/200,0,1);
 const shaped=(air?curve*(.65+.35*curveSkill)+(seed?rand(3)*Math.abs(curve)*.20*(1-curveSkill):0):0)*(club.workability??1);
 const spinApplied=air?clamp(spin/100*(club.spinResponse??1),-1,1)*(.36+.64*clamp(skills.spin/200,0,1)):0;
 let x=from[0],z=from[1],y=groundY(x,z),vx=0,vz=0,vy=0,safe=from.slice(),result='stopped',landing=from.slice(),hop=0;
 const push=phase=>frames.push({x,y,z,phase});
 const record=(kind,speed,lie,frame=frames.length-1)=>events.push({kind,speed,surface:lie,frame});
 function finish(){
   return {frames,events,landing,end:result==='holed'?pin.slice():result==='water'||result==='out'?safe:[x,z],result,dispersion:{lateral:lateral*spread,longitudinal:length*spread}};
 }
 function hazard(lie,speed){
   if(lie!=='water'&&lie!=='out')return false;
   result=lie;record(lie,speed,lie);
   return true;
 }
 function capture(ax,az,speed,settled=false){
   if(speed>=CUP_SPEED_LIMIT)return false;
   const [cx,cz]=segmentNearPin(ax,az,x,z);
   // A moving ball needs time and clearance to drop; a stopped ball
   // cannot stay suspended once its contact point is inside the rim.
   const radius=settled&&rimCapture?CUP_RADIUS:cupCaptureRadius(speed);
   const offset=Math.hypot(cx-pin[0],cz-pin[1]);
   if(rimCapture?offset>=radius:offset>radius)return false;
   const startY=groundY(cx,cz),bottom=height(...pin)-.16;
   x=cx;z=cz;y=startY;push('cup');record('cup',speed,'green');
   for(let j=1;j<=14;j++){
     const t=j/14, lateral=1-(1-t)**3;
     x=cx+(pin[0]-cx)*lateral;z=cz+(pin[1]-cz)*lateral;
     // Time accelerates under gravity, then slows at the bottom of the cup.
     const drop=t*t*(3-2*t);
     y=startY+(bottom-startY)*drop;push('cup');
   }
   result='holed';return true;
 }
 function contact(first,lie){
   const [gx,gz]=grade(x,z),normal=Math.max(0,gx*vx+gz*vz-vy);
   const speed=Math.hypot(vx,vz),s=turf[lie]??turf.rough;
   record('impact',normal,lie);
   if(first){
     const roll=club.roll*clamp(dist/club.carry,.1,1)*s.roll*(1-.40*wet);
     const budget=Math.max(.2,roll*(1-.81*spinApplied));
     const forward=Math.min(speed*.56,Math.sqrt(2*s.drag*budget)*1.13);
     const f=speed?forward/speed:0;vx*=f;vz*=f;
   } else {
     const f=.84-.10*wet-.08*Math.max(0,spinApplied);vx*=f;vz*=f;
   }
   const rebound=normal*s.rebound*(1-.45*wet)*(1-.18*Math.max(0,spinApplied));
   if(rebound<.56||hop>=3){vy=0;return;}
   hop++;vy=rebound+gx*vx+gz*vz;
 }
 push(air?'air':'roll');
 if(air&&dist>.001){
   // Spin models lift during flight as well as grip on first contact.
   const loft=club.loft*Math.min(1,Math.sqrt(dist/club.carry))*(1+.29*spinApplied);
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
     if((j>2&&y<=ly)||end){
       if(!end){
         const before=ay-groundY(ax,az),den=Math.max(1e-8,before+ly-y);
         const a=clamp(before/den,0,1);
         x=ax+(x-ax)*a;z=az+(z-az)*a;
       }
       // Evaluate velocity along the actual curved path; collision may be
       // between samples, which must not artificially reduce impact speed.
       const [px,pz]=flightAt(Math.max(0,t-.002));
       const [qx,qz]=flightAt(t);
       const perSec=MOTION_FPS/(airSteps*.002);
       vx=(qx-px)*perSec;vz=(qz-pz)*perSec;
       vy=(y1-y0+4*loft*((1-2*t)*(1.08-.16*t)-.16*t*(1-t)))*MOTION_FPS/airSteps;
       y=groundY(x,z);landing=[x,z];
       const lie=surface(x,z);
       push('contact');
       if(hazard(lie,Math.hypot(vx,vy,vz)))return finish();
       safe=[x,z];contact(true,lie);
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
 let airborne=hop>0;
 for(let j=0;j<620;j++){
   const speed=Math.hypot(vx,vz), prevX=x,prevZ=z;
   if(airborne){
     const drag=Math.exp(-.095*DT);
     const nx=x+vx*DT,nz=z+vz*DT,ny=y+vy*DT-G*DT*DT/2;
     const ly=groundY(nx,nz);
     vx*=drag;vz*=drag;vy-=G*DT;
     if(ny>ly){x=nx;y=ny;z=nz;push('bounce');continue;}
     const before=y-groundY(x,z);
     const a=clamp(before/Math.max(1e-8,before+ly-ny),0,1);
     x+=(nx-x)*a;z+=(nz-z)*a;y=groundY(x,z);
     const lie=surface(x,z);push('contact');
     if(hazard(lie,speed))return finish();
     safe=[x,z];
     const oldHop=hop;contact(false,lie);
     airborne=hop>oldHop;
     continue;
   }
   if(speed<REST_SPEED)break;
   const lie=surface(x,z),drag=(turf[lie]??turf.rough).drag*(1+.27*wet);
   const [gx,gz]=grade(x,z);
   const f=Math.max(0,1-drag*DT/speed);
   // Integrated rolling resistance can stop the ball, never reverse it.
   let nx=vx*f-gx*ROLL_GRAVITY*DT,nz=vz*f-gz*ROLL_GRAVITY*DT;
   if(nx*vx+nz*vz<=0){nx=0;nz=0;}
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
