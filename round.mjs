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
