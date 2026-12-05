import {currentHole,pin} from './course.mjs';
import {simulate} from './golf.mjs?v=bag2';

// A fixed, independent sample bank makes small UI changes comparable.
// Never use the committed stroke's seed here (solo or multiplayer).
const seeds=Array.from({length:384},(_,i)=>{
 let n=(0x4535ab21+Math.imul(i+1,0x9e3779b9))|0;
 n=Math.imul(n^(n>>>16),0x85ebca6b);
 n=Math.imul(n^(n>>>13),0xc2b2ae35);
 return ((n^(n>>>16))>>>2)+1;
});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Report the smallest radius covering the chosen share of sampled outcomes.
export const SHOT_RING_COVERAGE=.8;
export function shotRingRadius(missDistances){
 if(!missDistances.length)return null;
 const ordered=missDistances.toSorted((a,b)=>a-b);
 return ordered[Math.ceil(ordered.length*SHOT_RING_COVERAGE)-1];
}
const yieldToPage=()=>new Promise(resolve=>setTimeout(resolve,0));
const abort=()=>new DOMException('The planned shot is no longer current.','AbortError');
// 90% Wilson interval: a sample with zero hits does not prove impossibility.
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
export async function forecastShot(spec,{hole=currentHole.number,signal,samples=96,budgetMs=3}={}){
 const course=currentHole;
 const check=()=>{if(signal?.aborted||currentHole!==course||course.number!==hole)throw abort();};
 check();
 if(!Number.isFinite(samples)||!Number.isFinite(budgetMs))throw new RangeError('Forecast budget and sample count must be finite.');
 const count=Math.max(16,Math.min(seeds.length,Math.floor(samples)));
 const {from,target,club,spin,curve,skills,weather,pace,rimCapture,liePenalty}=spec;
 const inputs={from:[...from],target:[...target],club:{...club},spin,curve,skills:{...skills},weather:{...weather},pace,rimCapture,liePenalty};
 const cup=[...pin],reach=distance(inputs.from,inputs.target);
 if(!reach||!Number.isFinite(reach))throw new RangeError('Set a valid aim point before forecasting.');
 const air=inputs.club.loft>0;
 const kind=air?'landing':distance(cup,inputs.target)<=.30?'cup':'leave';
 const tolerance=kind==='landing'?Math.max(2,reach*.05):kind==='leave'?Math.max(.10,reach*.07):null;
 const nominal=simulate({...inputs,seed:0});
 // Use the same zero-error outcome as the blue preview marker. Wind can
 // shift the center without pretending that the same shift is random error.
 const center=air?nominal.landing:nominal.end;
 const misses=[];
 let hits=0,holed=0,sliceStart=performance.now();
 for(let i=0;i<count;i++){
  const result=simulate({...inputs,seed:seeds[i]});
  const dropped=result.result==='holed',legal=result.result==='stopped'||dropped;
  if(dropped)holed++;
  const last=result.frames.at(-1),physicalEnd=legal?result.end:[last.x,last.z];
  // Include hazards as physical outcomes, never the relief position.
  // If an interrupted flight never touched the ground, use its terminal point.
  const point=air&&result.frames.some(f=>f.phase==='contact')?result.landing:physicalEnd;
  misses.push(distance(point,center));
  if(kind==='cup'?dropped:legal&&distance(kind==='landing'?result.landing:result.end,inputs.target)<=tolerance)hits++;
  if(i+1<count&&performance.now()-sliceStart>=budgetMs){
   await yieldToPage();check();sliceStart=performance.now();
  }
 }
 check();
 const [low,high]=interval(hits,count);
 return {ring:{center,radius:shotRingRadius(misses),coverage:Math.round(SHOT_RING_COVERAGE*100)},chance:Math.round(100*hits/count),low,high,tolerance,kind,hits,samples:count,
   cupChance:air?null:Math.round(100*holed/count)};
}
