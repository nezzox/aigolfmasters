/** Pass 4 probe of all shipped and draft golf layouts. No mutation, rendering,
 * publication, or exhaustive round-playing claims. Prints JSON to stdout. */
import {readFile} from 'node:fs/promises';
import * as C from '../course.mjs';
import {simulate, maxCarry, MOTION_FPS, MOTION_BALL_RADIUS} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {mappedTreeTrunks} from '../course-landscape.mjs';
import {pebbleTreeTrunks} from '../pebble-world.mjs';

const fetchFile=async url=>{
 try{
  const data=await readFile(url,'utf8');
  return {ok:true,json:async()=>JSON.parse(data)};
 }catch(e){if(e.code==='ENOENT')return{ok:false};throw e;}
};
const putter=starterClubs[4],wedge=starterClubs[3];
const skills={power:13,control:13,curve:12,spin:12};
const weather={side:0,tail:0,wet:.2};
const legal=new Set(['tee','fairway','green','sand','rough','heavy','gravel']);
const angles=n=>Array.from({length:n},(_,i)=>[Math.cos(i*Math.PI*2/n),Math.sin(i*Math.PI*2/n)]);
const dirs=angles(8),searchDirs=angles(16);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d];
const round=(x,places=3)=>Number(x.toFixed(places));
const roundPoint=p=>p.map(x=>round(x));
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const shoot=(from,target,club,pace=1)=>simulate({from,target,club,pace,skills,weather,spin:0,curve:0,seed:0});
const lastMotion=shot=>{
 const k=shot.frames.length-2,v=shot.frames[k]?.phase==='roll'?shot.frames[k]:null,u=shot.frames[k-1];
 return v&&u?distance([v.x,v.z],[u.x,u.z])*MOTION_FPS:0;
};
function greenGrade(p,d=.45){
 const [x,z]=p;
 return Math.hypot(C.height(x+d,z)-C.height(x-d,z),C.height(x,z+d)-C.height(x,z-d))/(2*d);
}
function tryPutt(from){
 // Diagnose reachable physics, not a purported normal player's success rate.
 // Fit aim and pace with a small deterministic correction budget; a failure
 // means that this search found no solution, not that no legal solution exists.
 const cup=C.pin,r=distance(from,cup),heading=[(cup[0]-from[0])/r,(cup[1]-from[1])/r];
 const limit=maxCarry(from,putter,skills,weather);
 let best=Infinity,nearStopped=false,capRoll=false;
 for(const pace of [1,.75,1.25,.65,1.35]){
  let target=cup.slice();
  for(let i=0;i<6;i++){
   const shot=shoot(from,target,putter,pace);
   if(shot.result==='holed')return{ok:true,pace,target:roundPoint(target)};
   const miss=distance(shot.end,cup);
   if(miss<best)best=miss;
   if(miss<.054&&shot.result==='stopped')nearStopped=true;
   if(shot.frames.length>=620&&lastMotion(shot)>.15)capRoll=true;
   const ex=shot.end[0]-cup[0],ez=shot.end[1]-cup[1];
   // Pull the intended virtual target towards the observed landing error.
   const advance=Math.max(.2,(shot.end[0]-from[0])*heading[0]+(shot.end[1]-from[1])*heading[1]);
   const actual=Math.max(.35,distance(target,from));
   const gain=clamp(advance/actual,.42,2.4);
   target=[target[0]-clamp(ex*.82/gain,-r/2,r/2),target[1]-clamp(ez*.82/gain,-r/2,r/2)];
   // Rough/water outcomes otherwise pull the virtual shot behind the ball.
   if((target[0]-from[0])*heading[0]+(target[1]-from[1])*heading[1]<.3*r)target=point(from,heading,.3*r);
   const length=distance(target,from);
   if(length>limit)target=point(from,[(target[0]-from[0])/length,(target[1]-from[1])/length],limit);
  }
 }
 return{ok:false,best:round(best),nearStopped,capRoll};
}
function rings(a,b,max=32){
 const p=[];
 for(let d=a;d<=b;d+=max)for(const v of searchDirs)p.push(point(C.pin,v,d));
 return p;
}
function polygonInterior(poly,kind){
 const points=poly.outline;
 const x=points.map(p=>p[0]),z=points.map(p=>p[1]);
 const x0=Math.min(...x),x1=Math.max(...x),z0=Math.min(...z),z1=Math.max(...z);
 for(const a of [.5,.3,.7,.15,.85])for(const b of [.5,.3,.7,.15,.85]){
  const p=[x0+(x1-x0)*a,z0+(z1-z0)*b];
  if(C.surface(...p)===kind)return p;
 }
 return null;
}
function hazardPoints(h,kind,kindSet=new Set([kind])){
 const local=h.scenery?.();
 if(!local)return rings(5,85,5).filter(p=>C.surface(...p)===kind).slice(0,12);
 const all=[];
 for(const poly of local.polygons)if(kindSet.has(poly.kind)){
  const p=polygonInterior(poly,kind);
  if(p)all.push(p);
 }
 if(!all.length)return rings(8,80,8).filter(p=>C.surface(...p)===kind).slice(0,12);
 return all.sort((a,b)=>distance(C.pin,a)-distance(C.pin,b)).slice(0,12);
}
function recovery(p,lie){
 const clubs=lie==='sand'?[wedge]:[wedge,starterClubs[2],starterClubs[1],starterClubs[0]];
 let tried=0;
 for(const club of clubs){
  const limit=maxCarry(p,club,skills,weather)-.12;
  const distances=lie==='sand'?[12,20,29,39].filter(d=>d<=limit):Array.from({length:Math.max(0,Math.floor((limit-8)/4)+1)},(_,i)=>8+i*4);
  for(const r of distances)for(const d of (lie==='sand'?searchDirs:angles(32))){
   const aim=point(p,d,r);
   if(!['tee','fairway','green','rough','gravel'].includes(C.surface(...aim)))continue;
   tried++;
   const shot=shoot(p,aim,club);
   const end=C.surface(...shot.end);
   if(shot.result==='holed'||shot.result==='stopped'&&
     ['tee','fairway','green','rough','gravel'].includes(end)&&end!==lie&&distance(shot.end,p)>3)
     return {ok:true,tried,club:club.name,from:roundPoint(p),aim:roundPoint(aim),end:roundPoint(shot.end),endLie:end};
  }
 }
 return{ok:false,tried,from:roundPoint(p)};
}
function waterShot(h){
 const dirs=[...searchDirs].sort((a,b)=>a[1]-b[1]);
 for(const wet of hazardPoints(h,'water')){
  for(const dist of [6,12,22,32])for(const d of dirs){
   const from=point(wet,d,dist);
   if(!legal.has(C.surface(...from)))continue;
   const shot=shoot(from,wet,wedge);
   if(shot.result!=='water')continue;
   const hazard=shot.events.find(e=>e.kind==='water');
   return {ok:true,hazard:hazard?.surface??null,restore:C.surface(...shot.end),from:roundPoint(from),aim:roundPoint(wet),relief:roundPoint(shot.end)};
  }
 }
 return null;
}
function treeAudit(h){
 const mapped=h.theme==='pacific-coast'?pebbleTreeTrunks:mappedTreeTrunks;
 if(!h.scenery)return null;
 const trunks=mapped({...h,bounds:C.bounds,tee:C.tee,pin:C.pin},C.height);
 if(!trunks.length)return{trunks:0};
 for(const t of trunks.slice(0,20))for(const d of dirs){
  const from=point([t.x,t.z],d,5),aim=point([t.x,t.z],d,-8);
  if(!legal.has(C.surface(...from)))continue;
  const shot=shoot(from,aim,putter);
  const event=shot.events.find(e=>e.kind==='tree'&&e.treeId===t.id);
  if(event)return{trunks:trunks.length,hit:true,tree:t.id,phase:shot.frames[event.frame].phase,result:shot.result,
   from:roundPoint(from),aim:roundPoint(aim),end:roundPoint(shot.end)};
 }
 return{trunks:trunks.length,hit:false};
}
function forcedBoundsPenalty(){
 const [x0,x1,z0,z1]=C.bounds;
 const far=[point(C.tee,[1,0],x1-C.tee[0]+2),point(C.tee,[-1,0],C.tee[0]-x0+2),
  point(C.tee,[0,-1],C.tee[1]-z0+2),point(C.pin,[0,1],z1-C.pin[1]+2)];
 for(const [i,target] of far.entries()){
  const from=i===3?C.pin:C.tee;
  const shot=shoot(from,target,starterClubs[0]);
  if(shot.result==='out')return{ok:true,event:shot.events.at(-1)?.kind,restore:C.surface(...shot.end),
   from:roundPoint(from),aim:roundPoint(target),relief:roundPoint(shot.end)};
 }
 return null;
}
function summary(id,hole,rows){
 const maxSlope=Math.max(...rows.flatMap(r=>r.green.slope.map(v=>v.max)));
 return{id,terrain:hole.terrainMode??'legacy',holes:rows.length,
  aim2:rows.filter(r=>r.green.r2.find(v=>v.ok)).length,
  aim5:rows.filter(r=>r.green.r5.find(v=>v.ok)).length,
  candidates2:rows.reduce((n,r)=>n+r.green.r2.length,0),
  targets2:rows.reduce((n,r)=>n+r.green.r2.filter(v=>v.ok).length,0),
  maxSlope:round(maxSlope),flatCentral:rows.filter(r=>r.green.slope[0].max<.002).length,
  duneAlert:rows.filter(r=>r.green.slope[1].max>.16).map(r=>r.number),
  noAim2:rows.filter(r=>r.green.r2.length&&!r.green.r2.some(v=>v.ok)).map(r=>r.number),
  noAim5:rows.filter(r=>r.green.r5.length&&!r.green.r5.some(v=>v.ok)).map(r=>r.number),
  noGreen5:rows.filter(r=>!r.green.r5.length).map(r=>r.number),
  sand:[rows.filter(r=>r.sand?.ok).length,rows.filter(r=>r.sand).length],
  recover:[rows.filter(r=>r.heavy?.ok).length,rows.filter(r=>r.heavy).length],
  waterSeen:rows.filter(r=>r.waterOpen).length,
  waterHit:rows.find(r=>r.waterHit)?.waterHit??null,
  tree:rows.find(r=>r.tree?.hit)?.tree??null,
  out:rows.find(r=>r.out)?.out??null,
  plus:rows.map(r=>({hole:r.number,green:r.green,sand:r.sand,heavy:r.heavy}))
 };
}
const audit=[],requested=new Set(process.argv.slice(2));
try{
 for(const entry of C.COURSE_CATALOG){
  if(requested.size&&!requested.has(entry.id))continue;
  const course=await C.loadCourse(entry.id,{allowDraft:true,fetchFile});
  const rows=[];
  let waterHit=null,tree=null,out=null;
  for(const h of course.holes){
   C.selectHole(h.number,course.id);
   const green={r2:[],r5:[],slope:[]};
   for(const [key,r] of [['r2',2],['r5',5]])for(const vector of (r===2?dirs:dirs.filter((_,i)=>!(i%2)))){
    const p=point(C.pin,vector,r);
    if(C.surface(...p)==='green')green[key].push({from:roundPoint(p),...tryPutt(p)});
   }
   for(const radius of [1.25,4,7]){
    const p=[C.pin,...dirs.map(v=>point(C.pin,v,radius))].filter(q=>C.surface(...q)==='green');
    green.slope.push({r:radius,max:round(Math.max(...p.map(q=>greenGrade(q)))),count:p.length});
   }
   const sand=hazardPoints(h,'sand',new Set(['sand','beach']));
   const heavy=hazardPoints(h,'heavy',new Set(['wood','heath','scrub','wetland']));
   const spots=hazardPoints(h,'water').length>0;
   const safe=spots&&!waterHit?waterShot(h):null;
   const trunk=!tree?treeAudit(h):null;
   const boundary=!out?forcedBoundsPenalty():null;
   if(safe)waterHit=safe;
   if(trunk?.hit)tree=trunk;
   if(boundary)out=boundary;
   const sampleLie=(points,lie)=>{
    let first=null;
    for(const p of points.slice(0,3)){
     const result=recovery(p,lie);
     if(result.ok)return result;
     first??=result;
    }
    return first;
   };
   rows.push({number:h.number,green,sand:sampleLie(sand,'sand'),heavy:sampleLie(heavy,'heavy'),waterOpen:spots,
    waterHit:safe&&{hole:h.number,...safe},tree:trunk&&{hole:h.number,...trunk},out:boundary&&{hole:h.number,...boundary}});
  }
  audit.push(summary(entry.id,course,rows));
 }
}finally{C.selectHole(1,C.OLD_COURSE_ID);}
console.log(JSON.stringify(audit,null,2));
