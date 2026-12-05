import test from 'node:test';
import assert from 'node:assert/strict';
import {shotDistanceNotice} from '../shot-distance.mjs';
test('distance shows final displacement including bounce and roll from the tee and fairway',()=>{
 const shot={landing:[0,121],end:[0,145],frames:[{x:0,z:0},{x:0,y:18,z:121},{x:11,z:145}]};
 for(const [lie,label] of [['tee','Tee shot'],['fairway','Fairway shot']]){
  assert.deepEqual(shotDistanceNotice({lie,from:[0,0],shot,loft:12}),{label,meters:145});
 }
});
test('a water or out-of-bounds shot shows where the ball went, not penalty relief',()=>{
 assert.deepEqual(shotDistanceNotice({lie:'fairway',from:[3,0],loft:24,shot:{result:'water',end:[3,5],frames:[{x:3,z:80}]}}),{label:'Fairway shot',meters:80});
});
test('no notice for putts, other lies or an invalid trajectory',()=>{
 for(const [lie,loft] of [['green',0],['fairway',0],['rough',10],['sand',50]])
  assert.equal(shotDistanceNotice({lie,loft,from:[0,0],shot:{end:[0,8]}}),null);
 assert.equal(shotDistanceNotice({lie:'tee',loft:10,from:[0,0],shot:{end:[Infinity,8]}}),null);
});
