import {currentHole,pin} from './course.mjs';
import {simulate} from './golf.mjs?v=bag2';
import {shotPhysicalPoint} from './shot-distance.mjs';

import {SHOT_OUTCOME_COUNT} from './shot-outcomes.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function shotRingRadius(missDistances){
 return missDistances.length?Math.max(...missDistances):null;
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
export async function forecastShot(spec,{hole=currentHole.number,signal,samples=SHOT_OUTCOME_COUNT,budgetMs=3}={}){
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
 const nominal=simulate({...inputs,seed:0});
 // The blue marker and boundary describe physical rest, not first bounce
 // or the next lie after penalty relief. The carry odds remain separate.
 const center=shotPhysicalPoint(nominal,false);
 const misses=[0];
 let hits=0,holed=0,sliceStart=performance.now();
 for(let i=0;i<count;i++){
  const result=simulate({...inputs,outcomeIndex:i});
  const dropped=result.result==='holed',legal=result.result==='stopped'||dropped;
  if(dropped)holed++;
  const point=shotPhysicalPoint(result,air);
  misses.push(distance(shotPhysicalPoint(result,false),center));
  if(kind==='cup'?dropped:legal&&distance(point,inputs.target)<=tolerance)hits++;
  if(i+1<count&&performance.now()-sliceStart>=budgetMs){
   await yieldToPage();check();sliceStart=performance.now();
  }
 }
 check();
 const exact=count===SHOT_OUTCOME_COUNT;
 const chance=Math.round(100*hits/count);
 const [low,high]=exact?[chance,chance]:interval(hits,count);
 return {ring:{center,radius:shotRingRadius(misses),exact},chance,low,high,tolerance,kind,hits,samples:count,
   cupChance:air?null:Math.round(100*holed/count)};
}
