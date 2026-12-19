import {OLD_COURSE_ID} from './course-registry.mjs';
import {scoringReward,validLandingRewards} from './shot-rewards.mjs';

export const ROUND_OPTIONS=[6,9,12,18];

// Consecutive holes, in course order. For an odd split, the middle
// starts on the earlier of the two equally central tees.
export function multiplayerSections(length,total=18){
 if(!ROUND_OPTIONS.includes(length)||!Number.isInteger(total)||length>total)return [];
 if(length===total)return [{id:'full',label:'Full course',first:1,last:total}];
 const gap=total-length;
 return [['front','Front',1],['middle','Middle',1+Math.floor(gap/2)],['back','Back',1+gap]]
  .filter(([id])=>id!=='middle'||gap>=2)
  .map(([id,label,first])=>({id,label,first,last:first+length-1}));
}

export const scoreLabel=score=>score===0?'E':score>0?'+'+score:'−'+Math.abs(score);

const namedRatings={
 '-4':'Condor','-3':'Albatross','-2':'Eagle','-1':'Birdie',
 0:'Par',1:'Bogey',2:'Double bogey',3:'Triple bogey',4:'Quadruple bogey',
};

export function holeRating(par,strokes){
 const score=strokes-par;
 return strokes===1?'Hole in one':namedRatings[score]??(Math.abs(score)+(score<0?' under par':' over par'));
}

const historicalReward=score=>score<=-3?750:score===-2?500:score===-1?300:score===0?175:0;
export function holeResult({number,name,par},strokes,landingRewards=0){
 const score=strokes-par;
 const reward=scoringReward(par,strokes)+landingRewards;
 const rating=holeRating(par,strokes);
 return {number,name,par,strokes,score,reward,landingRewards,rating};
}

export function roundTotal(results){
 return results.reduce((total,hole)=>{
  for(const key of ['strokes','par','score','reward'])total[key]+=hole[key];
  return total;
 },{strokes:0,par:0,score:0,reward:0});
}

export function validCheckpoint(round,courseOrHoles){
 const course=Array.isArray(courseOrHoles)?{id:OLD_COURSE_ID,holes:courseOrHoles}:courseOrHoles;
 const holes=course?.holes;
 const id=round?.courseId===undefined?OLD_COURSE_ID:round.courseId;
 if(!course||!Array.isArray(holes)||typeof id!=='string'||id!==course.id) return false;
 const first=round?.firstHole===undefined?1:round.firstHole;
 if(!round||!multiplayerSections(round.length,holes.length).some(section=>section.first===first)||
    !Number.isInteger(round.number)||round.number<first||round.number>=first+round.length||
    !Number.isInteger(round.count)||round.count<0||!Number.isInteger(round.season)||round.season<0||
    !Number.isFinite(round.elapsed)||round.elapsed<0||!Array.isArray(round.ball)||round.ball.length!==2||
    !round.ball.every(Number.isFinite)||!Array.isArray(round.results)||round.results.length!==round.number-first||
    (round.landingRewards!==undefined&&!validLandingRewards(round.landingRewards,round.count)))return false;
 const limits=holes[round.number-1]?.bounds;
 if(!Array.isArray(limits)||limits.length!==4||!limits.every(Number.isFinite))return false;
 const [x0,x1,z0,z1]=limits,[x,z]=round.ball;
 return x>=x0&&x<=x1&&z>=z0&&z<=z1&&round.results.every((r,i)=>{
  if(!r||!Number.isInteger(r.strokes)||r.strokes<1)return false;
  const hole=holes[first-1+i];
  if(!hole)return false;
  const expected=holeResult(hole,r.strokes,r.landingRewards??0);
  if(!['number','name','par','score'].every(key=>r[key]===expected[key]))return false;
  // Old checkpoints were already paid under the previous system: keep
  // their scorecard and bank, rather than recalculating or rejecting them.
  return r.landingRewards===undefined?r.reward===historicalReward(r.score):
    validLandingRewards(r.landingRewards,r.strokes)&&r.reward===expected.reward;
 });
}
