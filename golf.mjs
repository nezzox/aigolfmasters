import {surface,height,pin} from './course.mjs';
export const clubs=[
 {name:'Driver',carry:231,roll:23,loft:20},{name:'5-järn',carry:169,roll:12,loft:25},
 {name:'Pitching wedge',carry:105,roll:6,loft:28},{name:'Sand wedge',carry:65,roll:3.2,loft:25},
 {name:'Putter',carry:24,roll:0,loft:0},
];
export const skillNames=['power','control','curve','spin'];
export const validBuild=s=>skillNames.every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=200)&&skillNames.reduce((n,k)=>n+s[k],0)===50;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export function maxCarry(from,club,skills,w,curve=0){
 const lie=surface(...from),factor={tee:1,fairway:.97,green:.92,rough:.82,heavy:.63}[lie]??.69;
 return club.loft?Math.max(3,club.carry*(.78+.22*skills.power/200)*factor*(1-Math.abs(curve)/320)+w.tail*.9):club.carry*(.84+.16*skills.power/200)*(lie==='green'?1:.7);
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
export const MOTION_BALL_RADIUS=.055;
const DT=1/MOTION_FPS, G=9.81;
const turf={
 tee:{rebound:.22,drag:2.6,roll:.79},fairway:{rebound:.25,drag:2.7,roll:1},
 green:{rebound:.28,drag:2.25,roll:1},rough:{rebound:.15,drag:4.7,roll:.43},
 heavy:{rebound:.07,drag:7.7,roll:.16},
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
export function simulate({from,target,club,spin,curve,skills,weather,seed=0}){
 const frames=[],events=[];
 const rand=n=>{const f=Math.sin((seed+n)*12.9898)*43758.5453;return (f-Math.floor(f))*2-1;};
 const air=club.loft>0, wet=clamp(weather.wet??0,0,1);
 const aimed=limitTarget(from,target,maxCarry(from,club,skills,weather,curve));
 const dist=Math.hypot(aimed[0]-from[0],aimed[1]-from[1]);
 const error=seed?Math.min(12,dist*(air?.048:.020))*(1-.9*skills.control/200):0;
 const ux=dist?(aimed[0]-from[0])/dist:0,uz=dist?(aimed[1]-from[1])/dist:0;
 const actual=[aimed[0]+(air?weather.side*dist/80:0)+rand(1)*error*uz+rand(2)*error*.48*ux,
               aimed[1]-rand(1)*error*ux+rand(2)*error*.48*uz];
 const shaped=air?curve*(.80+.20*skills.curve/200)+(seed?rand(3)*Math.abs(curve)*.13*(1-skills.curve/200):0):0;
 const spinApplied=spin/100*(.48+.52*skills.spin/200);
 let x=from[0],z=from[1],y=groundY(x,z),vx=0,vz=0,vy=0,safe=from.slice(),result='stopped',landing=from.slice(),hop=0;
 const push=phase=>frames.push({x,y,z,phase});
 const record=(kind,speed,lie,frame=frames.length-1)=>events.push({kind,speed,surface:lie,frame});
 function finish(){
   return {frames,events,landing,end:result==='holed'?pin.slice():result==='water'||result==='out'?safe:[x,z],result};
 }
 function hazard(lie,speed){
   if(lie!=='water'&&lie!=='out')return false;
   result=lie;record(lie,speed,lie);
   return true;
 }
 function capture(ax,az,speed){
   if(speed>4.5)return false;
   const [cx,cz]=segmentNearPin(ax,az,x,z);
   // Pace narrows the effective mouth. Segment testing prevents a lip crossing
   // from getting skipped at frame boundaries.
   if(Math.hypot(cx-pin[0],cz-pin[1])>clamp(.24-speed*.038,.068,.24))return false;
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
   const loft=club.loft*Math.min(1,Math.sqrt(dist/club.carry));
   const airSteps=Math.max(16,Math.round(Math.sqrt(8*loft/G)*MOTION_FPS));
   const y0=y,y1=groundY(...actual),ax0=x,az0=z;
   const drag=.44+clamp(dist/club.carry,0,1)*.32;
   const ease=t=>-Math.expm1(-t*drag)/-Math.expm1(-drag);
   for(let j=1;j<=airSteps;j++){
     const t=j/airSteps,end=j===airSteps,u=ease(t);
     const ax=x,az=z,ay=y;
     [x,z]=pathPoint([ax0,az0],actual,shaped,u);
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
       const [px,pz]=pathPoint([ax0,az0],actual,shaped,ease(Math.max(0,t-.002)));
       const [qx,qz]=pathPoint([ax0,az0],actual,shaped,u);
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
   const drag=(turf[surface(x,z)]??turf.rough).drag*(1+.27*wet);
   const norm=Math.hypot(actual[0]-x,actual[1]-z)||1;
   const speed=Math.sqrt(2*drag*dist);
   vx=(actual[0]-x)/norm*speed;vz=(actual[1]-z)/norm*speed;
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
   if(speed<.08)break;
   const lie=surface(x,z),drag=(turf[lie]??turf.rough).drag*(1+.27*wet);
   const [gx,gz]=grade(x,z);
   const f=Math.max(0,1-drag*DT/speed);
   // Integrated rolling resistance can stop the ball, never reverse it.
   let nx=vx*f-gx*5.4*DT,nz=vz*f-gz*5.4*DT;
   if(nx*vx+nz*vz<=0){nx=0;nz=0;}
   x+=(vx+nx)*DT*.5;z+=(vz+nz)*DT*.5;y=groundY(x,z);
   const next=surface(x,z);
   if(next==='green'&&capture(prevX,prevZ,speed))return finish();
   push('roll');
   if(hazard(next,speed))return finish();
   safe=[x,z];vx=nx;vz=nz;
 }
 y=groundY(x,z);push('rest');
 return finish();
}
