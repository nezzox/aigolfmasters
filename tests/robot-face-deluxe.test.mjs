import test from 'node:test';
import assert from 'node:assert/strict';
import {faceOptions,fixedRobotModels,normalizeRobotParts,robotFaceChoice,robotHeadWithFace,robotFaceMood,screenFace} from '../robot-face.mjs';
import {drawRobot,robotPose,robotHelmetCenter,ROBOT_HEAD_SCALE} from '../robot3d.mjs';
import {drawRobot as drawPreviousRobot} from '../releases/true-courses-78.7/robot3d.mjs';
import {careerFile,readCareerFile} from '../career-file.mjs';
import {getCourse} from '../course.mjs';

const parts=fixedRobotModels.map(model=>({model,color:'#cddfe9'}));
const skills={power:13,control:15,curve:11,spin:11};
const golf={robot:[0,0],aim:[0,100],groundHeight:()=>0,phase:'studio',studio:true,parts};
const fixtures=[golf,{...golf,studio:false,phase:'swing',swingProgress:.48,armorPreview:true}];
const path=(profile,id)=>({...profile,parts:[robotHeadWithFace(parts[0],id),...parts.slice(1)]});
const faceOf=p=>screenFace(p.face??p.model);

test('all 27 expressive choices are distinct, bounded, and preserve legacy render fallback',()=>{
 const signatures=new Set();
 const groupSizes=Object.fromEntries(['Classic','Anime','Arcade','Oddballs'].map(group=>[group,faceOptions.filter(x=>x.group===group).length]));
 assert.deepEqual(groupSizes,{Classic:5,Anime:7,Arcade:7,Oddballs:8});
 for(const choice of faceOptions){
  const golfer=path({skills},choice.id),head=golfer.parts[0],f=faceOf(head);
  assert.equal(robotFaceChoice(head),choice.id);
  assert.equal(robotFaceMood(head.model),choice.mood);
  assert.deepEqual(normalizeRobotParts(golfer.parts),golfer.parts);
  assert.equal(head.color,parts[0].color);
  assert.ok(f.strokes.length||f.glyph?.some(mesh=>mesh.length));
  if(f.glyph){
   assert.ok(f.glyph.every(m=>m.length%6===0&&m.every(x=>Number.isFinite(x)&&Math.abs(x)<.76)));
   assert.ok(f.glyph.reduce((sum,m)=>sum+m.length,0)>60,'visible Blender glyph');
  }
  signatures.add(JSON.stringify([f.strokes,f.glyph]));
 }
 assert.equal(signatures.size,faceOptions.length);
});

test('enlarged visor is exactly 150% in workshop and swing without changing club pose or body',()=>{
 assert.equal(ROBOT_HEAD_SCALE,1.5);
 const dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0),diff=(a,b)=>a.map((x,i)=>x-b[i]);
 function collect(f,fixture){
  const visor=[],boot=[],{legs}=robotPose(fixture);
  const poseNearFoot=p=>legs.some(l=>[l.ankle,l.toe,l.heel].some(q=>Math.hypot(...diff(p,q))<.103));
  f([],fixture,{triSurface:(a,c,k,v)=>{
    if(c[0]===.009&&c[1]===.017&&c[2]===.025)visor.push(...v);
    if(v.every(p=>poseNearFoot(p)))boot.push(...v);
  }});
  return {visor,boot};
 }
 for(const fixture of fixtures){
  const pose=robotPose(fixture),center=robotHelmetCenter(pose);
  const a=collect(drawPreviousRobot,fixture),b=collect(drawRobot,fixture);
  assert.equal(a.visor.length,b.visor.length);
  assert.ok(a.visor.length>1500);
  assert.equal(a.boot.length,b.boot.length);
  assert.deepEqual(a.boot,b.boot,'foot positions and anatomy preserved');
  for(let i=0;i<a.visor.length;i++){
   for(const axis of [pose.headSide,pose.headUp,pose.gaze]){
    const drift=dot(diff(b.visor[i],center),axis)-dot(diff(a.visor[i],pose.head),axis)*1.5;
    assert.ok(Math.abs(drift)<1e-8,'uniform helmet scaling, including lens');
   }
  }
 }
});

test('every modeled expression is rendered on the actual curved visor',()=>{
 const faces=new Set();
 for(const choice of faceOptions.slice(5)){
  const state={...golf,...path({},choice.id)};
  const pose=robotPose(state),center=robotHelmetCenter(pose);
  const f=faceOf(state.parts[0]),triangles=[];
  drawRobot([],state,{triSurface:(a,c,k,v,n)=>{
   if(c===f.color||c===f.accent)triangles.push(...v.flat());
  }});
  assert.ok(triangles.length>70,choice.label+' visible');
  assert.ok(triangles.every(Number.isFinite));
  for(let i=0;i<triangles.length;i+=3)assert.ok(Math.hypot(...triangles.slice(i,i+3).map((v,j)=>v-center[j]))<.23);
  faces.add(JSON.stringify(triangles));
 }
 assert.equal(faces.size,22);
});

test('career export/import carries only known head expressions',async()=>{
 const career={upgrades:{power:35,control:40,curve:0,spin:0}};
 const g=path({skills},'hearts');
 const doc=careerFile({golfer:g,bank:1234,introPlayed:true,career});
 const read=()=>readCareerFile(JSON.stringify(doc),getCourse);
 assert.deepEqual((await read()).golfer,g);
 doc.career.golfer.parts[0].face='unknown-player-content';await assert.rejects(read());
 doc.career.golfer.parts[0].face='hearts';
 doc.career.golfer.parts[1].face='hearts';await assert.rejects(read());
});
