export const HOLE_GOAL_REWARD=250;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const short=lie=>lie==='fairway'||lie==='green';
const rough=lie=>lie==='rough'||lie==='heavy';
const goal=(family,id,title,detail,check)=>Object.freeze({family,id,title,detail,check});

const scoreGoals=[[0,'Play par or better'],[-1,'Make birdie or better'],[1,'Bogey or better'],[-2,'Make eagle or better']]
 .map(([n,title])=>goal('score','score:'+n,title,'Hole out in '+(n===0?'par or fewer':n===1?'no more than one over par':n===-1?'at least one under par':'at least two under par')+'.',
  s=>s.holed&&s.strokes<=s.par+n));
const driveTypes=[
 ['Fairway finder','Finish on the fairway',s=>s.endLie==='fairway','run'],
 ['Clean landing','Land and finish on the fairway',s=>s.landLie==='fairway'&&s.endLie==='fairway','run'],
 ['Carry test','Carry the distance and finish on the fairway',s=>s.endLie==='fairway','carry'],
 ['Draw finder','Play at least 12 Draw and finish on the fairway',s=>s.curve<=-12&&s.endLie==='fairway','run'],
 ['Fade finder','Play at least 12 Fade and finish on the fairway',s=>s.curve>=12&&s.endLie==='fairway','run'],
 ['Straight finder','Play a straight shot and finish on the fairway',s=>s.curve===0&&s.endLie==='fairway','run'],
];
const driveGoals=[55,65,75,85,95,105].flatMap(d=>driveTypes.map(([title,text,check,metric],i)=>
 goal('tee','tee:'+i+':'+d,title,text+' on your tee shot, at least '+d+' m '+(metric==='carry'?'in the air':'from the tee')+'.',
 s=>s.strokes===1&&s.startLie==='tee'&&s.loft&&s[metric]>=d&&check(s))));
const approachGoals=[18,25,32,40,52,65].flatMap(d=>[3,4,5,6,8,10,12,15,18,22].map(r=>
 goal('approach','approach:'+d+':'+r,'Approach to '+r+' m','From at least '+d+' m out, play a lofted shot that finishes on the green within '+r+' m of the cup.',
 s=>s.loft&&s.fromPin>=d&&s.endLie==='green'&&s.toPin<=r)));
const escapeFrom=[
 ['sand','Bunker escape','a bunker',s=>s.startLie==='sand'],
 ['rough','Rough rescue','the rough',s=>rough(s.startLie)],
 ['heavy','Deep rough rescue','the heavy rough',s=>s.startLie==='heavy'],
];
const escapeTo=[
 ['fairway','the fairway',s=>s.endLie==='fairway'],
 ['green','the green',s=>s.endLie==='green'],
 ['short','the fairway or green',s=>short(s.endLie)],
 ['hole','the green within 10 m of the cup',s=>s.endLie==='green'&&s.toPin<=10],
];
const escapeGoals=escapeFrom.flatMap(([kind,title,where,start])=>escapeTo.flatMap(([lie,to,finish])=>[0,4,8,12,16].map(n=>
 goal(kind,'recover:'+kind+':'+lie+':'+n,title,'From '+where+', finish on '+to+(n?' after moving the ball at least '+n+' m':'')+'.',
 s=>start(s)&&finish(s)&&s.run>=n))));
const puttGoals=[.75,1,1.25,1.5,2,2.5,3,4].flatMap(d=>[0,.2,.4,.6,.9].map(r=>
 goal('putt','putt:'+d+':'+r,r?'Lag putt':'Sink a putt',
 'From at least '+d+' m away, '+(r?'putt to within '+r+' m of the cup.':'hole the putt.'),
 s=>!s.loft&&s.startLie==='green'&&s.fromPin>=d&&(r?s.endLie==='green'&&s.toPin<=r:s.holed))));
export const HOLE_GOALS=Object.freeze([...scoreGoals,...driveGoals,...approachGoals,...escapeGoals,...puttGoals]);

function hash(s){
 let h=2166136261;
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
 h=Math.imul(h^(h>>>16),0x7feb352d);return (h^(h>>>15))>>>0;
}
const roundPattern=/^[0-9a-f]{32}$/;
export function getHoleGoal(roundId,hole){
 if(!roundPattern.test(roundId??'')||!Number.isInteger(hole?.number)||!point(hole.pin))return null;
 const bound=hole.bounds;
 const bunker=Boolean(hole.bunkers?.length||hole.scenery?.()?.polygons.some(p=>p.kind==='sand'&&
  (!bound||p.outline.some(([x,z])=>x>=bound[0]&&x<=bound[1]&&z>=bound[2]&&z<=bound[3]))));
 const rescue=family=>escapeGoals.filter(g=>(family==='sand'?g.family==='sand':g.family!=='sand')&&
  (hole.par!==3||!g.id.includes(':fairway:')));
 const groups=[
  ...(hole.par===3?[scoreGoals.slice(0,3)]:[scoreGoals,driveGoals]),
  approachGoals,puttGoals,rescue('rough'),
  ...(bunker?[rescue('sand')]:[]),
 ];
 const key='hole-goal-v1:'+roundId+':'+hole.courseId+':'+hole.number;
 const draw=groups[hash(key)%groups.length];
 return draw[hash(key+':variant')%draw.length];
}
export function shotMeetsHoleGoal(goal,shot,hole,club,lieAt){
 if(!goal||!club||!point(shot?.from)||!point(shot?.end)||!point(hole?.pin)||
   !Number.isInteger(shot.strokes)||shot.strokes<1||!['holed','stopped'].includes(shot.result)||shot.penalty)return false;
 const holed=shot.result==='holed',end=shot.end,from=shot.from;
 const loft=club.loft>0,landing=loft&&point(shot.landing)?shot.landing:null;
 return goal.check({strokes:shot.strokes,par:hole.par,holed,loft,curve:shot.curve,
  startLie:lieAt(...from),endLie:holed?'green':lieAt(...end),landLie:landing?lieAt(...landing):null,
  fromPin:distance(from,hole.pin),toPin:holed?0:distance(end,hole.pin),run:distance(from,end),carry:landing?distance(from,landing):0});
}
