import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,drawRobot} from '../robot3d.mjs';
import {tee,pin} from '../course.mjs';

const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const key=a=>a.map(v=>v.toFixed(7)).join(',');

test('the pelvis is sewn to both thighs without open edges in the visible hip envelope',()=>{
 const poses=[
  ['idle',{phase:'plan',planningIdle:true,idleTime:1}],
  ['top',{phase:'swing',swingProgress:.48}],
  ['strike',{phase:'swing',swingProgress:.67}],
  ['follow-through',{phase:'swing',swingProgress:.87}],
  ['putting',{phase:'swing',swingClub:'putt',swingProgress:.67}],
  ['studio',{studio:true}]
 ];
 for(const [name,fixture] of poses){
  const state={robot:tee,aim:pin,hideBag:true,...fixture};
  const p=robotPose(state),edges=new Map();
  drawRobot([],state,{triSurface:(_,__,finish,tri)=>{
   if(finish!=='matte')return;
   for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3],v=sub(midpoint(a,b),p.hip);
    const y=dot(v,p.pelvisUp),x=dot(v,p.hipLine),front=dot(v,p.hipFront);
    // Inspect the body and top of the thighs, not arm cuffs or fingers.
    if(y<-.115||y>.025||Math.abs(x)>.205||Math.abs(front)>.115)continue;
    const ends=[key(a),key(b)].sort(),k=ends.join(';');
    if(ends[0]===ends[1])continue;
    const edge=edges.get(k)??{ends,count:0,x,y};
    edge.count++;
    edges.set(k,edge);
   }
  }});
  // The relaxed wrist and fingers can enter the same box. Identify the
  // connected hip shell by shared vertices, rather than counting a nearby
  // cuff's deliberately hidden edge as an opening in the pelvis.
  const at=new Map();
  for(const edge of edges.values())for(const v of edge.ends){
    if(!at.has(v))at.set(v,[]);
    at.get(v).push(edge);
  }
  const unseen=new Set(edges.values()),shells=[];
  while(unseen.size){
    const first=unseen.values().next().value,group=[first];
    unseen.delete(first);
    for(let i=0;i<group.length;i++)for(const v of group[i].ends)for(const edge of at.get(v)){
      if(unseen.delete(edge))group.push(edge);
    }
    shells.push(group);
  }
  shells.sort((a,b)=>b.length-a.length);
  const hip=shells[0]??[];
  assert.ok(hip.length>680,name+' must actually exercise the connected hip shell');
  for(const side of [-1,1])assert.ok(hip.some(e=>side*e.x>.11&&e.y<-.075),name+' is missing a connected upper thigh');
  assert.ok(hip.every(e=>e.count===2),name+' has an open seam or overlapping edge');
 }
});
