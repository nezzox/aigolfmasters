import test from 'node:test';
import assert from 'node:assert/strict';
import {faceNames,fixedRobotModels,normalizeRobotParts,robotFaceMood,robotFaceModel,screenFace} from '../robot-face.mjs';

test('legacy saved robot shapes migrate to one chassis without losing the face mood or colours',()=>{
 const colors=['#152637','#364857','#a422aa','#339922'];
 for(let head=0;head<50;head++){
  const original=[head,0,49,29].map((model,index)=>({model,color:colors[index]}));
  const result=normalizeRobotParts(original);
  assert.deepEqual(result.map(p=>p.model),[8+10*Math.floor(head/10),...fixedRobotModels.slice(1)]);
  assert.deepEqual(result.map(p=>p.color),colors);
  assert.deepEqual(original.map(p=>p.model),[head,0,49,29]);
  assert.deepEqual(normalizeRobotParts(result),result);
 }
});
test('all five face choices retain compatible numeric IDs and distinct screen graphics',()=>{
 const ids=faceNames.map((_,mood)=>robotFaceModel(mood));
 assert.deepEqual(ids.map(robotFaceMood),[0,1,2,3,4]);
 assert.equal(new Set(ids.map(id=>JSON.stringify(screenFace(id).strokes))).size,5);
 assert.equal(robotFaceModel(50),8);
});
