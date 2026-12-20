import {currentHole,pin} from './course.mjs';
import {simulate} from './golf.mjs?v=bag2';
import {shotPhysicalPoint} from './shot-distance.mjs';

import {SHOT_OUTCOME_COUNT} from './shot-outcomes.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function shotRingRadius(missDistances){
 return missDistances.length?Math.max(...missDistances):null;
}
// A convex outer envelope covers the entire piecewise-linear track of every
// bounded strike outcome, not only the two endpoints of the nominal shot.
export function rolloutEnvelope(points){
 if(points.length<3)return [];
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function chain(reverse){
  const edge=[];
  for(let i=0;i<sorted.length;i++){
   const p=sorted[reverse?sorted.length-1-i:i],q=edge.at(-1);
   if(q&&q[0]===p[0]&&q[1]===p[1])continue;
   while(edge.length>1&&cross(edge[edge.length-2],edge.at(-1),p)<=0)edge.pop();
   edge.push(p);
  }
  return edge.slice(0,-1);
 }
 const hull=[...chain(false),...chain(true)];
 return hull.length>=3?hull:[];
}
function collectRollout(points,shot,touchdown,finish){
 const first=shot.frames.findIndex(f=>f.phase==='contact');
 points.push(touchdown,finish);
 if(first<0)return;
 for(let i=first;i<shot.frames.length;i++)points.push([shot.frames[i].x,shot.frames[i].z]);
}
const yieldToPage=()=>new Promise(resolve=>setTimeout(resolve,0));
const abort=()=>new DOMException('The planned shot is no longer current.','AbortError');
// Keep a Wilson band for partial samples; full tables are exact for the locked inputs.
function interval(hits,count){
 const z=1.6448536269514722,p=hits/count,z2=z*z,den=1+z2/count;
 const middle=(p+z2/(2*count))/den;
 const radius=z*Math.sqrt((p*(1-p)+z2/(4*count))/count)/den;
 return [Math.max(0,Math.floor(100*(middle-radius))),Math.min(100,Math.ceil(100*(middle+radius)))];
}

/**
 * Sample the real simulator with the selected club, shot, skills, lie and
 * conditions. "landing" means a legal shot that carries within the stated
 * distance of the selected point (not where it stops). A "cup" putt must
 * actually drop. A "leave" putt must stop near the selected point, or drop
 * if the cup itself is within that tolerance.
 *
 * The cup chance is reported on every putt, including off-centre aim to
 * allow for break. Cancellation discards the whole estimate; chunks yield
 * so that aiming and the 3D backdrop remain interactive.
 */
export async function forecastShot(spec,{hole=currentHole.number,signal,samples=SHOT_OUTCOME_COUNT,budgetMs=3,includeRollout=true}={}){
 const course=currentHole;
 const check=()=>{if(signal?.aborted||currentHole!==course||course.number!==hole)throw abort();};
 check();
 if(!Number.isFinite(samples)||!Number.isFinite(budgetMs))throw new RangeError('Forecast budget and sample count must be finite.');
 const count=Math.max(16,Math.min(SHOT_OUTCOME_COUNT,Math.floor(samples)));
 const {from,target,club,spin,curve,skills,weather,pace,rimCapture,liePenalty}=spec;
 const inputs={from:[...from],target:[...target],club:{...club},spin,curve,skills:{...skills},weather:{...weather},pace,rimCapture,liePenalty};
 const cup=[...pin],reach=distance(inputs.from,inputs.target);
 if(!reach||!Number.isFinite(reach))throw new RangeError('Set a valid aim point before forecasting.');
 const air=inputs.club.loft>0;
 const kind=air?'landing':distance(cup,inputs.target)<=.30?'cup':'leave';
 const tolerance=kind==='landing'?Math.max(2,reach*.05):kind==='leave'?Math.max(.10,reach*.07):null;
 // For the live map, retain the exact 96 outcomes but do not record
 // animation, impact sound events or the unused convex roll envelope.
 const needFrames=air&&includeRollout&&count===SHOT_OUTCOME_COUNT;
 const mode={summaryOnly:!needFrames};
 const nominal=simulate({...inputs,seed:0},mode);
 // The two physical points answer different questions. Separate the first
 // touchdown from the ending position after all bounces and roll.
 const center=shotPhysicalPoint(nominal,air),finishCenter=shotPhysicalPoint(nominal,false);
 const misses=[0],finishMisses=[0],rolloutPoints=[],stops=[];
 if(needFrames)collectRollout(rolloutPoints,nominal,center,finishCenter);
 let hits=0,holed=0,sliceStart=performance.now();
 for(let i=0;i<count;i++){
  const result=simulate({...inputs,outcomeIndex:i},mode);
  const dropped=result.result==='holed',legal=result.result==='stopped'||dropped;
  if(dropped)holed++;
  const point=shotPhysicalPoint(result,air);
  const finish=shotPhysicalPoint(result,false);
  stops.push(finish);
  misses.push(distance(point,center));finishMisses.push(distance(finish,finishCenter));
  if(needFrames)collectRollout(rolloutPoints,result,point,finish);
  if(kind==='cup'?dropped:legal&&distance(point,inputs.target)<=tolerance)hits++;
  if(i+1<count&&performance.now()-sliceStart>=budgetMs){
   await yieldToPage();check();sliceStart=performance.now();
  }
 }
 check();
 const exact=count===SHOT_OUTCOME_COUNT;
 const chance=Math.round(100*hits/count);
 const [low,high]=exact?[chance,chance]:interval(hits,count);
 const radius=shotRingRadius(misses),ring={center,radius,exact};
 // Highlight the common first-touchdown area only at 80%+ Control.
 // The original radius still includes every outcome. No additional
 // simulations or per-pointer sorting are used to draw the inner ring.
 if(air&&exact&&inputs.skills.control>=160){
  const ranked=misses.slice(1).sort((a,b)=>a-b);
  const coreRadius=ranked[Math.ceil(count*.8)-1];
  if(coreRadius>0&&coreRadius<radius-1e-6)ring.coreRadius=coreRadius;
 }
 return {ring,finishRing:{center:finishCenter,radius:shotRingRadius(finishMisses),exact},
   stops,rollout:needFrames?rolloutEnvelope(rolloutPoints):[],chance,low,high,tolerance,kind,hits,samples:count,
   cupChance:air?null:Math.round(100*holed/count)};
}
