import test from 'node:test';
import assert from 'node:assert/strict';
import {lookAxes,planningCamera,cinematicFrameDelta,ballChasePose,smoothTrackingView} from '../course-camera.mjs';
import {pathPoint} from '../golf.mjs';

const projectX=({r,k},eye,point)=>{
 const rel=point.map((v,i)=>v-eye[i]);
 return rel.reduce((sum,v,i)=>sum+r[i]*v,0)/-rel.reduce((sum,v,i)=>sum+k[i]*v,0);
};
test('planning camera keeps left and right rough and aim directions on the same side as the map',()=>{
 for(const ball of [[-25,210],[26,210]])for(const compact of [false,true]){
  const pose=planningCamera(ball,.04,()=>0,compact);
  const x=(dx,z)=>projectX(lookAxes(pose.eye,pose.look,true),pose.eye,[ball[0]+dx,0,z]);
  assert(x(-7,235)<0&&x(7,235)>0);
  assert(x(-21,258)<0&&x(21,258)>0);
  assert(x(-7,235)<x(0,235)&&x(0,235)<x(7,235));
  assert(pose.eye[2]<ball[1]&&pose.look[2]>ball[1]);
 }
});
test('draw and fade keep their mapped sides in gameplay, without flipping workshop or light cameras',()=>{
 const eye=[0,2,-5],look=[0,0,20],game=lookAxes(eye,look,true),studio=lookAxes(eye,look);
 for(const curve of [-45,45]){
  const [x,z]=pathPoint([0,0],[0,40],curve,.5);
  assert.equal(Math.sign(projectX(game,eye,[x,1,z])),Math.sign(curve));
 }
 assert.equal(game.r[0],-studio.r[0]);
 assert.deepEqual(game.k,studio.k);
 assert.deepEqual(game.u,studio.u);
});

test('a flyover starts at its first drawn frame and does not jump after a tab stall',()=>{
 const clock={};
 assert.equal(cinematicFrameDelta(clock,1000),0);
 assert.equal(cinematicFrameDelta(clock,1016),16);
 assert.equal(cinematicFrameDelta(clock,7016),50);
 assert.equal(cinematicFrameDelta(clock,7049),33);
 assert.equal(cinematicFrameDelta(clock,7040),0);
});

test('the tracking camera keeps its heading on a slow putt that rolls backward',()=>{
 const frames=Array.from({length:31},(_,i)=>({x:0,y:.04,z:i<15?i*.009:(30-i)*.009,phase:'roll'}));
 const pose=ballChasePose(frames,26,frames[26],[0,1],16,()=>0,true);
 assert.deepEqual(pose.heading,[0,1]);
 assert(pose.eye[2]<frames[26].z);
});
test('a hard lateral bounce turns the camera gradually, with continuous ground clearance',()=>{
 const frames=Array.from({length:61},(_,i)=>({x:Math.max(0,i-30)*.4,y:.04+Math.max(0,1-Math.abs(i-30)/6)*1.25,z:Math.min(i,30)*.4,phase:'air'}));
 const p=ballChasePose(frames,37,frames[37],[0,1],16,()=>.15);
 assert.ok(p.heading[0]>0&&p.heading[0]<.05);
 assert.ok(p.eye[1]>=1);
 assert.ok(Math.abs(p.look[1]-frames[37].y)<.50);
});

test('the cinematic clock adapts when frame delivery is steadily slow',()=>{
 const clock={};
 let time=0;
 cinematicFrameDelta(clock,time);
 assert.equal(cinematicFrameDelta(clock,time+=140),50);
 for(let i=0;i<18;i++)cinematicFrameDelta(clock,time+=140);
 assert.equal(cinematicFrameDelta(clock,time+=140),140);
 assert(cinematicFrameDelta(clock,time+=3000)<200);
});

test('a sustained sub-2 Hz renderer still completes the replay instead of spending whole seconds on one pose',()=>{
 const clock={};let t=0;
 cinematicFrameDelta(clock,t);
 assert.equal(cinematicFrameDelta(clock,t+=1000),50);
 assert.equal(cinematicFrameDelta(clock,t+=1010),50);
 assert.equal(cinematicFrameDelta(clock,t+=985),240);
 for(let i=0;i<9;i++)cinematicFrameDelta(clock,t+=990);
 assert.equal(cinematicFrameDelta(clock,t+=995),995);
});

test('extra contact samples do not move the ball camera look-ahead in time',()=>{
 const regular=Array.from({length:32},(_,i)=>({x:i*.02,y:i*.003,z:i*.13,time:i,phase:'roll'}));
 const middle={x:.31,y:.0465,z:2.015,time:15.5,phase:'contact'};
 const extra=[...regular.slice(0,16),middle,...regular.slice(16)];
 const lookup=(frames,t)=>{
  if(t<=0)return 0;
  if(t>=frames.at(-1).time)return frames.length-1;
  const j=frames.findIndex(f=>f.time>t),prev=frames[j-1];
  return j-1+(t-prev.time)/(frames[j].time-prev.time);
 };
 const sample={x:.36,y:.054,z:2.34};
 const old=ballChasePose(regular,18,sample,[0,1],16,()=>0,false,1);
 const current=ballChasePose(extra,18,sample,[0,1],16,()=>0,false,1,lookup);
 assert.deepEqual(current,old);
});


test('fast ball stays in the same part of the view across uneven refresh intervals',()=>{
 let view=null,time=0;
 for(const dt of [8,17,34,8,7,48,16,9,33]){
  time+=dt;
  const ball={x:time*.017,y:time*.012,z:time*.071};
  const eye=[ball.x+.91,ball.y+2.9,ball.z-7.6];
  const look=[ball.x,ball.y-.30,ball.z+1.46];
  view=smoothTrackingView(view,eye,look,ball,dt,1);
  view.eye.forEach((v,i)=>assert(Math.abs(v-eye[i])<1e-10));
  view.look.forEach((v,i)=>assert(Math.abs(v-look[i])<1e-10));
 }
 // Still smooth a sudden change in desired orbit relative to the ball.
 const ball={x:1,y:2,z:5};
 const previous={eye:[0,4,0],look:[0,2,6],anchor:[0,2,3]};
 const tracked=smoothTrackingView(previous,[5,6,2],[5,2,8],ball,16,1);
 assert(tracked.eye[0]>1&&tracked.eye[0]<5);
 assert.equal(tracked.eye[2],2);
 const transition=smoothTrackingView(previous,[5,6,2],[5,2,8],ball,16,0);
 assert(transition.eye[2]>0&&transition.eye[2]<1);
});

test('passing a timeline sample on a curve does not step the chase heading',()=>{
 const frames=Array.from({length:64},(_,i)=>({x:.018*i*i,y:3,z:i*.36,phase:'air'}));
 const pose=t=>ballChasePose(frames,t,{x:.018*t*t,y:3,z:t*.36},[0,1],16,()=>0);
 const a=pose(23.999),b=pose(24.001);
 assert(Math.hypot(a.heading[0]-b.heading[0],a.heading[1]-b.heading[1])<.00005);
});
