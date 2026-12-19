import test from 'node:test';
import assert from 'node:assert/strict';
import {jointHardware} from '../robot-joint-hardware.mjs';
import {robotAnkleJointFrame,robotPose,robotShoe} from '../robot3d.mjs';
import {robotPose as previousPose,robotShoe as previousShoe} from '../releases/true-courses-79.6/robot3d.mjs';
import {starterClubs} from '../equipment.mjs';

const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n);
const mag=v=>Math.hypot(...v),dist=(a,b)=>mag(sub(a,b)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const before=1e-8;
test('Blender joint parts have finite vertices, assigned finishes and bounded size',()=>{
 assert.deepEqual(Object.keys(jointHardware),['hip-housing','hip-rotor','ankle-coupling']);
 assert.ok(Object.values(jointHardware).reduce((s,p)=>s+p.triangles.length,0)<1200,'shared hardware stays within articulated-mesh budget');
 for(const {vertices,triangles} of Object.values(jointHardware)){
  assert.ok(vertices.every(v=>v.length===6&&v.every(Number.isFinite)));
  assert.ok(triangles.every(([a,b,c,k])=>[a,b,c].every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length)&&k>=0&&k<=3));
  assert.ok(new Set(triangles.map(t=>t[3])).size>=3);
 }
});

test('each ankle socket bridges the real instep and shin through putting, swing and pickup without changing contact',()=>{
 const groundHeight=(x,z)=>-.10*x+.09*z;
 const modes=[
  {studio:true}, {phase:'plan',planningIdle:true,idleTime:1.75},
  {phase:'swing',swingProgress:.48}, {phase:'swing',swingProgress:.85},
  {phase:'swing',swingProgress:.67,swingClub:'putt'},
  {phase:'swing',pickupProgress:.24,selectedClub:starterClubs[0]},
  {phase:'swing',pickupProgress:.55,selectedClub:starterClubs[0]},
 ];
 for(const mode of modes){
  const scene={robot:[1,15],aim:[-20,110],groundHeight,...mode};
  const p=robotPose(scene),old=previousPose(scene);
  assert.deepEqual(p.legs,old.legs,'does not move the foot plant, leg skeleton or heel pivot');
  assert.deepEqual(p.clubHead,old.clubHead,'does not move contact with the ball');
  for(const [i,leg] of p.legs.entries()){
   const rings=robotShoe(leg,groundHeight),f=robotAnkleJointFrame(leg,rings);
   assert.deepEqual(rings,previousShoe(old.legs[i],groundHeight),'does not replace or reshape the terrain-conforming sole');
   const crest=rings[8][rings[8].length/4].p;
   assert.ok(dist(f.origin,[crest[0],crest[1]-.014,crest[2]])<before);
   const upper=add(f.origin,mul(f.axis,f.span)),toKnee=sub(leg.knee,leg.ankle);
   assert.ok(dist(upper,add(leg.ankle,mul(toKnee,.073/mag(toKnee))))<before);
   assert.ok(f.span>.040&&f.span<.14,'fits the distance between shoe and shin in each pose');
   assert.ok([f.side,f.axis,f.front].every(v=>Math.abs(mag(v)-1)<before));
   assert.ok(Math.max(Math.abs(dot(f.axis,f.side)),Math.abs(dot(f.axis,f.front)),Math.abs(dot(f.side,f.front)))<before);
   assert.ok(f.origin[1]-groundHeight(f.origin[0],f.origin[2])>.06,'lower attachment remains safely inside the upper boot, well above the turf');
  }
 }
});
