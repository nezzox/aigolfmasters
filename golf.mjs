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
export function simulate({from,target,club,spin,curve,skills,weather,seed=0}){
 const frames=[], push=(x,z,y=height(x,z)+.055)=>frames.push({x,y,z});
 const rand=n=>{const f=Math.sin((seed+n)*12.9898)*43758.5453;return (f-Math.floor(f))*2-1;};
 const air=club.loft>0;
 const aimed=limitTarget(from,target,maxCarry(from,club,skills,weather,curve));
 const dist=Math.hypot(aimed[0]-from[0],aimed[1]-from[1]);
 const error=seed?Math.min(12,dist*.048)*(1-.9*skills.control/200):0;
 const actual=[aimed[0]+(air?weather.side*dist/80:0)+rand(1)*error,aimed[1]+rand(2)*error*.48];
 const d=Math.hypot(actual[0]-from[0],actual[1]-from[1])||1,ux=(actual[0]-from[0])/d,uz=(actual[1]-from[1])/d;
 const shaped=air?curve*(.80+.20*skills.curve/200)+(seed?rand(3)*Math.abs(curve)*.13*(1-skills.curve/200):0):0;
 const airSteps=Math.max(16,Math.round((1.1+dist/75)*40));
 const cup=(x,z,speed)=>Math.hypot(x-pin[0],z-pin[1])<(speed>5?.10:.23)&&speed<10;
 let x=from[0],z=from[1],safe=from.slice(),result='stopped',landing=from.slice();
 function finish(){return {frames,landing,end:result==='holed'?pin.slice():result==='water'||result==='out'?safe:[x,z],result};}
 function ground(speed){
   const lie=surface(x,z);
   if(lie==='water'||lie==='out'){result=lie;return true;}
   if(lie==='green'&&cup(x,z,speed)){x=pin[0];z=pin[1];push(x,z,height(x,z)-.06);result='holed';return true;}
   safe=[x,z];return false;
 }
 push(x,z);
 if(air){
   for(let j=1;j<=airSteps;j++){
     const t=j/airSteps;
     [x,z]=pathPoint(from,actual,shaped,t);
     const loft=club.loft*Math.min(1,Math.sqrt(dist/club.carry));
     push(x,z,height(...from)*(1-t)+height(...actual)*t+4*loft*t*(1-t)+.055);
   }
   landing=[x,z];if(ground(16))return finish();
   const lie=surface(x,z);
   const roll=club.roll*clamp(dist/club.carry,.1,1)*({green:1,fairway:1,rough:.43,heavy:.16,tee:.79}[lie]??.4)*(1-.43*weather.wet);
   const spinApplied=spin/100*(.48+.52*skills.spin/200);
   for(let j=1;j<=24;j++){
      const delta=roll*.17/24;
      x+=ux*delta;z+=uz*delta;
      push(x,z,height(x,z)+.055+Math.abs(Math.sin(j/24*Math.PI*2))*(1-j/24)*Math.min(1.7,roll*.12));
      if(ground(10))return finish();
   }
   const speed=Math.sqrt(2*2.35*Math.max(.2,roll*(.82-.8*spinApplied)));
   return rollOut(speed);
 }
 return rollOut(Math.sqrt(2*2.25*dist));
 function rollOut(v){
   let vx=ux*v,vz=uz*v;
   for(let j=0;j<620;j++){
     const speed=Math.hypot(vx,vz);if(speed<.08)break;
     const lie=surface(x,z);
     const friction=({green:2.25,tee:2.6,fairway:2.7,rough:4.7,heavy:7.7}[lie]??3)*(1+weather.wet*.27);
     const gx=(height(x+.2,z)-height(x-.2,z))/.4,gz=(height(x,z+.2)-height(x,z-.2))/.4;
     const f=Math.max(0,1-friction/(speed*50));
     vx=vx*f-gx*.11;vz=vz*f-gz*.11;
     x+=vx/50;z+=vz/50;push(x,z);
     if(ground(speed))return finish();
   }
   return finish();
 }
}
