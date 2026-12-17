import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clubById,starterClubs,shopClubs} from '../equipment.mjs';
import {clubComparison} from '../club-comparison.mjs';
import {clubRangeReference,maxCarry,simulate} from '../golf.mjs';
import {selectHole,tee} from '../course.mjs';

const skills={power:13,control:13,curve:12,spin:12};
const starter=clubById('starter/driver'),ballAway=clubById('ball-away/driver');
const accurate=clubById('pong/driver');

test('club comparisons use the currently equipped model instead of the original set',()=>{
 const first=clubComparison(ballAway,starter,skills);
 const back=clubComparison(starter,ballAway,skills);
 assert.equal(first.distanceDelta,'+16.6 m');
 assert.equal(first.ringDelta,'+1.2 m wider');
 assert.equal(back.distanceDelta,'−16.6 m');
 assert.equal(back.ringDelta,'−1.2 m tighter');
 assert.equal(back.previous,ballAway.label);
 assert.equal(clubComparison(ballAway,ballAway,skills).same,true);
 assert.equal(clubComparison(ballAway,clubById('starter/putter'),skills),null);
 assert.ok(clubComparison(accurate,ballAway,skills).traits.some(t=>t.startsWith('Shape response')));
});
test('simulator maximum range and strike limits agree with full driver benchmark',()=>{
 selectHole(1);
 const ref=clubRangeReference(ballAway,skills);
 assert.equal(ref.distance,maxCarry(tee,ballAway,skills,{}));
 const sample=simulate({from:tee,target:[tee[0],tee[1]+ref.distance],club:ballAway,spin:0,curve:0,skills,weather:{},outcomeIndex:1});
 assert(ref.radius<=Math.hypot(sample.dispersion.lateral,sample.dispersion.longitudinal));
 assert(ref.radius>.92*Math.hypot(sample.dispersion.lateral,sample.dispersion.longitudinal));
 assert(clubRangeReference(ballAway,{...skills,control:170}).radius<ref.radius);
 assert(clubRangeReference(ballAway,{...skills,power:170}).distance>ref.distance);
});
test('putters use a level green and a meaningful fine-grained finish limit',()=>{
 const next=clubById('ball-away/putter'),base=clubById('starter/putter');
 const ref=clubComparison(next,base,skills);
 assert.equal(ref.distanceLabel,'Max putt');
 assert.match(ref.baseline,/level green/);
 assert.equal(ref.distanceDelta,'+0.6 m');
 assert.equal(ref.ringDelta,'−0.01 m tighter');
 assert.deepEqual(ref.traits,[]);
});
test('all available catalog profiles resolve fresh numbers with the correct reference lie',()=>{
 for(const profile of [...starterClubs,...shopClubs]){
  const {distance,radius,lie}=clubRangeReference(profile,skills);
  assert(Number.isFinite(distance)&&distance>0);
  assert(Number.isFinite(radius)&&radius>0);
  assert.equal(lie,profile.kind==='driver'?'tee':profile.kind==='putter'?'green':'fairway');
 }
});
