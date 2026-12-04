import {OLD_COURSE_ID} from './course-registry.mjs';

export const ROUND_OPTIONS=[6,9,12,18];

export const scoreLabel=score=>score===0?'E':score>0?'+'+score:'−'+Math.abs(score);

export function holeResult({number,name,par},strokes){
 const score=strokes-par;
 const reward=score<=-3?750:score===-2?500:score===-1?300:score===0?175:0;
 const rating=strokes===1?'Hole in one':score<=-3?'Albatross':score===-2?'Eagle':score===-1?'Birdie':score===0?'Par':score===1?'Bogey':'Hole complete';
 return {number,name,par,strokes,score,reward,rating};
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
 if(!round||round.length>holes.length||!ROUND_OPTIONS.includes(round.length)||!Number.isInteger(round.number)||round.number<1||round.number>round.length||
    !Number.isInteger(round.count)||round.count<0||!Number.isInteger(round.season)||round.season<0||
    !Number.isFinite(round.elapsed)||round.elapsed<0||!Array.isArray(round.ball)||round.ball.length!==2||
    !round.ball.every(Number.isFinite)||!Array.isArray(round.results)||round.results.length!==round.number-1)return false;
 const limits=holes[round.number-1]?.bounds;
 if(!Array.isArray(limits)||limits.length!==4||!limits.every(Number.isFinite))return false;
 const [x0,x1,z0,z1]=limits,[x,z]=round.ball;
 return x>=x0&&x<=x1&&z>=z0&&z<=z1&&round.results.every((r,i)=>{
  if(!r||!Number.isInteger(r.strokes)||r.strokes<1)return false;
  if(!holes[i])return false;
  const expected=holeResult(holes[i],r.strokes);
  return ['number','name','par','score','reward'].every(key=>r[key]===expected[key]);
 });
}
