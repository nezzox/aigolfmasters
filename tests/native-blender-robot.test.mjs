import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {armorRest,armorTransform} from '../native-blender-robot.mjs';
import {drawRobot,robotPose} from '../robot3d.mjs';

const defaultInput={robot:[0,0],aim:[42,110],groundHeight:(x,z)=>.003*x+.007*z,phase:'plan',selectedClub:{name:'Driver',slot:'driver',family:'driver'}};
const fromModel=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]+m[i+12]);
const near=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<.0002,`Mismatch: ${actual} / ${expected}`));
const anchors=await readFile(new URL('../golf-render-lab/assets/links-golfer.glb',import.meta.url)).then(raw=>{
 const j=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString());
 return new Map(j.nodes.map(node=>[node.name,node.translation??[0,0,0]]));
});

const poses=[
 {...defaultInput,planningIdle:true,idleTime:2.1},
 ...[.04,.27,.39,.61,.725,.91,.98].map(pickupProgress=>({...defaultInput,pickupProgress})),
 ...[0,.21,.40,.67,.91,1].map(swingProgress=>({...defaultInput,phase:'swing',swingProgress})),
];

test('Blender rigid shell matrices use original pose joints from idle and pickup through downswing',()=>{
 for(const s of poses){
  const pose=robotPose(s);
  near(fromModel(armorTransform('torso',pose),[0,0,0]),pose.chest);
  near(fromModel(armorTransform('pelvis',pose),[0,0,0]),pose.hip);
  for(const [i,side] of ['R','L'].entries()){
   const arm=pose.arms[i],leg=pose.legs[i];
   for(const [part,next,start,end] of [
    ['upper_arm','forearm',arm.shoulder,arm.elbow],['forearm','hand',arm.elbow,arm.wrist],
    ['thigh','shin',leg.hip,leg.knee],['shin','boot',leg.knee,leg.ankle],
   ]){
    const from=anchors.get(part+'.'+side),to=anchors.get(next+'.'+side),delta=to.map((v,i)=>v-from[i]);
    const m=armorTransform(part+'.'+side,pose,armorRest(from,to));
    assert.ok([...m].every(Number.isFinite));
    near(fromModel(m,[0,0,0]),start);
    near(fromModel(m,delta),end);
   }
  }
 }
});

test('native callback consumes existing rig pose and per-piece colors; bag slots and shoe contact unchanged',()=>{
 const state={...defaultInput,armorPreview:true,pickupProgress:.79,parts:[{model:6,color:'#121314'},{color:'#102031'},{color:'#304050'},{color:'#506070'}]};
 function run(addon){
  const sole=[],bag=[];let triangles=0;
  drawRobot([],state,{triSurface(){triangles++;},bagDraw(slot,make){bag.push(slot);make([]);},soleContact(pt,i){sole.push([pt,i]);},blenderArmor:addon});
  return {sole,bag,triangles};
 }
 const before=run(undefined);
 let received;
 const after=run((pose,colors)=>received={pose,colors});
 assert.deepEqual(received.pose,robotPose(state));
 assert.deepEqual(received.colors[2],[48/255,64/255,80/255]);
 assert.deepEqual(after.sole,before.sole);
 assert.deepEqual(after.bag,before.bag);
 assert.ok(after.triangles>0&&after.triangles<before.triangles);
});
