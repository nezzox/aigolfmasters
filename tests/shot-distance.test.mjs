import test from 'node:test';
import assert from 'node:assert/strict';
import {shotDistanceNotice,shotDistanceMeters,lastShotLabel} from '../shot-distance.mjs';
test('distance shows final displacement including bounce and roll from the tee and fairway',()=>{
 const shot={landing:[0,121],end:[0,145],frames:[{x:0,z:0},{x:0,y:18,z:121},{x:11,z:145}]};
 for(const [lie,label] of [['tee','Tee shot'],['fairway','Fairway shot'],['rough','Rough shot'],['heavy','Heavy rough shot']]){
  assert.deepEqual(shotDistanceNotice({lie,from:[0,0],shot,loft:12}),{label,meters:145});
 }
});
test('a water or out-of-bounds shot shows where the ball went, not penalty relief',()=>{
 assert.deepEqual(shotDistanceNotice({lie:'fairway',from:[3,0],loft:24,shot:{result:'water',end:[3,5],frames:[{x:3,z:80}]}}),{label:'Fairway shot',meters:80});
});
test('no notice for putts, other lies or an invalid trajectory',()=>{
 for(const [lie,loft] of [['green',0],['fairway',0],['sand',50]])
  assert.equal(shotDistanceNotice({lie,loft,from:[0,0],shot:{end:[0,8]}}),null);
 assert.equal(shotDistanceNotice({lie:'tee',loft:10,from:[0,0],shot:{end:[Infinity,8]}}),null);
});

test('leaderboard uses actual last position for short putts and formats empty rows',()=>{
 assert.equal(lastShotLabel(shotDistanceMeters([2,4],{end:[2,4.42]})),'0.4 m');
 assert.equal(lastShotLabel(142.13),'142 m');
 assert.equal(lastShotLabel(undefined),'—');
});

test('recap judges the physical finish rather than first contact or penalty relief',async()=>{
 const {shotRecap,shotRecapText,recapDiagram}=await import('../shot-distance.mjs');
 const shot={landing:[4,154],end:[0,20],frames:[{phase:'contact',x:4,z:154},{phase:'roll',x:4,z:166}],result:'water'};
 const recap=shotRecap({from:[0,0],aim:[0,150],shot,planned:{landing:[0,154],end:[0,165]},loft:20,ring:{center:[0,165],radius:3}});
 assert.equal(recap.rollout,12);
 assert.deepEqual(recap.comparison,{right:4,ahead:1});
 assert.equal(recap.zone,false);
 const diagram=recapDiagram(recap);
 assert(Math.hypot(diagram.x-52,diagram.y-25)>diagram.radius);
 const inside=shotRecap({from:[0,0],aim:[0,150],shot,loft:20,ring:{center:[4,167],radius:3}});
 assert.equal(inside.zone,true);
 const scale=recapDiagram(inside);
 assert(Math.abs(Math.hypot(scale.x-52,scale.y-25)/scale.radius-1/3)<1e-10);

 assert.match(shotRecapText(recap),/Carry 154 m · Rollout 12 m · Total 166 m · 1.0 m long, 4.0 m right vs plan · Outside finish limit/);
});
