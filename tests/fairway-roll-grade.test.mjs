import test from 'node:test';
import assert from 'node:assert/strict';
import {fairwayRollSlopeBoost} from '../turf-contact.mjs';

test('ordinary fairway grades have stronger downhill pull without changing direction',()=>{
 assert.equal(fairwayRollSlopeBoost('fairway',0,0),1);
 for(const [x,z] of [[.14,0],[0,-.35],[-.21,.28]]){
  assert.equal(fairwayRollSlopeBoost('fairway',x,z),2);
 }
});
test('extreme banks have a bounded boost and every other lie keeps the original response',()=>{
 for(const lie of ['green','tee','rough','heavy','sand','gravel']){
  assert.equal(fairwayRollSlopeBoost(lie,.21,-.28),1,lie);
 }
 for(const [x,z] of [[.8,0],[1.5,-1],[-4,-3]]){
  const added=Math.hypot(x,z)*(fairwayRollSlopeBoost('fairway',x,z)-1);
  assert(Math.abs(added-.45)<1e-10);
 }
});
