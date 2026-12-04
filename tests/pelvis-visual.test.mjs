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
    const k=[key(a),key(b)].sort().join(';');
    edges.set(k,(edges.get(k)??0)+1);
   }
  }});
  assert.ok(edges.size>680,name+' must actually exercise the hip shell');
  assert.ok([...edges.values()].every(count=>count===2),name+' has an open seam or overlapping edge');
 }
});
