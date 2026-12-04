import test from 'node:test';
import assert from 'node:assert/strict';
import {robotPose,drawRobot,SWING_IMPACT} from '../robot3d.mjs';
import {tee,pin,height} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';

const sub=(a,b)=>a.map((v,i)=>v-b[i]),sum=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n);
const mag=v=>Math.hypot(...v),dist=(a,b)=>mag(sub(a,b)),unit=v=>mul(v,1/(mag(v)||1));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const fixture={robot:tee,aim:pin,phase:'swing',hideBag:true,parts:Array.from({length:4},()=>({model:0,color:'#e6edf2'}))};
const slot=name=>starterClubs.find(c=>c.slot===name)??starterClubs[0];
function pointToSegment(p,a,b){
 const axis=sub(b,a),d=sub(p,a),s=Math.max(0,Math.min(1,dot(axis,d)/dot(axis,axis)));
 return dist(p,sum(a,mul(axis,s)));
}

test('over 350 distinct game poses keep safe reach, exact hold and finite matte body geometry',()=>{
 const tracks=[
  ['full','driver'],['draw','wood-3'],['fade','driver'],['hook','iron-7'],['slice','driver'],['punch','iron-7'],
  ['pitch','wedge-sw'],['chip','wedge-pw'],['lob','wedge-sw'],['bunker','wedge-sw'],['putt','putter'],
  ['walk','wedge-sw'],['idle','driver'],['waiting','driver'],
 ];
 let count=0;
 for(const [kind,name] of tracks)for(let f=0;f<=26;f++){
   const t=f===26?SWING_IMPACT:f/25,studio=false,walk=kind==='walk',idle=kind==='idle'||kind==='waiting';
   const s={...fixture,studio,phase:idle?(kind==='waiting'?'waiting':'plan'):'swing',planningIdle:idle,idleTime:t*8,
     swingClub:kind==='putt'?'putt':'full',swingProgress:walk||idle?0:t,swingAnimation:kind,pickupProgress:walk?t:null,
     selectedClub:slot(name),hideBag:kind==='putt',aim:f%2?pin:[pin[0]+37,pin[1]-3],
     parts:fixture.parts.map(part=>({...part,color:f%2?'#111114':part.color}))};
   const p=robotPose(s),label=kind+' at '+t;
   for(const a of p.arms){
     assert(pointToSegment(p.head,a.elbow,a.wrist)>.145,label+' forearm intersects the helmet');
     assert(dist(a.elbow,p.chest)>.200,label+' elbow crosses inside the ribcage');
     if(a.glove&&p.showClub&&!walk)assert(mag(cross(sub(a.hand,p.grip),p.handleAxis))<1e-5,label+' hand leaves the club');
   }
   for(const l of p.legs){
     const shin=unit(sub(l.ankle,l.knee)),thigh=unit(sub(l.knee,l.hip));
     assert(dot(shin,thigh)>.05,label+' knee over-flexes');
   }
   if(!walk&&!idle&&t===SWING_IMPACT)assert(dist(p.clubHead,[tee[0],height(...tee)+.055,tee[1]])<1e-5);
   let body=0;
   // Draw the actual game mesh (including the changing suit and shoulder),
   // not just a sweep of the skeleton or a detached visual fixture.
   drawRobot([],s,{triSurface:(out,c,type,v,n)=>{
     if(type!=='matte'&&type!=='emissive')return;
     body++;
     for(let i=0;i<3;i++){
       assert(v[i].every(Number.isFinite)&&n[i].every(Number.isFinite),label+' non-finite vertex');
       assert(Math.abs(mag(n[i])-1)<1e-6,label+' invalid shading normal');
     }
   }});
   assert(body>12000,label+' missing body');
   count++;
 }
 assert.equal(count,378);
});

test('both shoulder seams are closed and consistently wound from stance through crossover and release',()=>{
 const scenarios=[{studio:true},{planningIdle:true,phase:'plan',idleTime:1.75},{swingProgress:.48,swingAnimation:'hook'},
   {swingProgress:.47,swingAnimation:'full'},{swingProgress:.82,swingAnimation:'draw'}];
 for(const scenario of scenarios){
   const state={...fixture,selectedClub:slot('driver'),...scenario};
   const {arms}=robotPose(state),edges=new Map();
   const key=p=>p.map(x=>Math.round(x*1e6)).join(',');
   drawRobot([],state,{triSurface:(out,c,type,points)=>{
     if(type!=='matte')return;
     for(let i=0;i<3;i++){
       const a=points[i],b=points[(i+1)%3],mid=mul(sum(a,b),.5);
       if(dist(a,b)<1e-8||arms.every(arm=>dist(mid,arm.shoulder)>.105))continue;
       const q=key(a),r=key(b),forward=q<r,name=forward?q+';'+r:r+';'+q;
       const [count,winding]=edges.get(name)??[0,0];
       edges.set(name,[count+1,winding+(forward?1:-1)]);
     }
   }});
   assert(edges.size>550);
   assert([...edges.values()].every(([count,winding])=>count===2&&winding===0),'open or reversed shoulder panel');
 }
});

test('caddie no longer splits or stretches the planted legs and studio uses a near-upright stance',()=>{
 const start={...fixture,hideBag:false,selectedClub:slot('driver')};
 let maxSpread=0,maxReach=0;
 for(let f=0;f<=200;f++){
   const pose=robotPose({...start,pickupProgress:f/200});
   maxSpread=Math.max(maxSpread,dist(pose.legs[0].toe,pose.legs[1].toe));
   maxReach=Math.max(maxReach,...pose.legs.map(l=>dist(l.hip,l.ankle)));
 }
 assert(maxSpread<.74&&maxReach<.88,'walking stride or leg extension exceeds human scale');
 const neutral=robotPose({...fixture,studio:true});
 for(const l of neutral.legs)assert(dot(unit(sub(l.knee,l.hip)),unit(sub(l.ankle,l.knee)))>.91);
});

test('driver loads the trail side and then rolls onto the fixed trail toe without lengthening the shoe',()=>{
 const y=height(...fixture.robot),state={...fixture,selectedClub:slot('driver'),groundHeight:()=>y};
 const at=t=>robotPose({...state,swingAnimation:'full',swingProgress:t});
 const address=at(0),top=at(.475),strike=at(SWING_IMPACT),finish=at(1);
 const position=p=>dot(sub(p.hip,address.hip),p.f);
 assert.ok(position(top)<-.075,'load against the trail foot in the backswing');
 assert.ok(position(strike)>.125&&position(finish)>.175,'lead leg receives the hips on release');
 assert.ok(finish.legs[1].heel[1]>address.legs[1].heel[1]+.14,'trail heel visibly rolls off the turf');
 for(let i=0;i<=160;i++){
   const p=at(i/160);
   assert.deepEqual(p.legs[0].toe,address.legs[0].toe);
   assert.deepEqual(p.legs[0].heel,address.legs[0].heel);
   const trail=p.legs[1];
   assert.deepEqual(trail.toe,address.legs[1].toe);
   const axis=sub(trail.heel,trail.toe);
   // Remove the static 7 mm difference in anchor height; the radius is
   // the actual limb's contact geometry, not a length stretched by lift.
   assert.ok(Math.abs(mag([axis[0],axis[1]-.007,axis[2]])-.229)<1e-6);
 }
});

test('the putt is driven by rocking shoulders over a quiet pelvis, not torso translation',()=>{
 const at=t=>robotPose({...fixture,selectedClub:slot('putter'),swingClub:'putt',swingProgress:t});
 const neutral=at(0),backswing=at(.52),finish=at(.93);
 const roll=p=>p.arms[0].shoulder[1]-p.arms[1].shoulder[1];
 assert.ok(dist(backswing.hip,finish.hip)<.003,'pelvis stays still');
 assert.ok(dist(backswing.chest,finish.chest)<.075,'chest stays over the stance');
 assert.ok(roll(backswing)>roll(neutral)+.027);
 assert.ok(roll(finish)<roll(neutral)-.034);
 assert.ok(dist(backswing.grip,finish.grip)>.37,'putter releases even with a quiet lower body');
 for(const p of [backswing,finish])for(let i=0;i<2;i++){
   assert.deepEqual(p.legs[i].toe,neutral.legs[i].toe);
   assert.deepEqual(p.legs[i].heel,neutral.legs[i].heel);
 }
});
