import test from 'node:test';
import assert from 'node:assert/strict';
import {lookAxes,planningCamera} from '../course-camera.mjs';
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
