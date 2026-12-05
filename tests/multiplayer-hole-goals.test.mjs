import test from 'node:test';
import assert from 'node:assert/strict';
import {HOLE_GOALS,HOLE_GOAL_REWARD,getHoleGoal,shotMeetsHoleGoal} from '../multiplayer-hole-goals.mjs';
import {hasMultiplayerHoleGoalReward,localShotRewardTotal,recordMultiplayerShotRewards} from '../shot-rewards.mjs';
const byId=id=>HOLE_GOALS.find(g=>g.id===id);
const wedge={loft:45},putter={loft:0};
const hole={courseId:'test-course',number:3,pin:[0,100],par:4};
const alice='a'.repeat(16),bob='b'.repeat(16);
const lieAt=(x,z)=>x<0?'sand':z>=80?'green':z>0?'fairway':'tee';

test('200 distinct playable rules deterministically draw one common challenge per hole',()=>{
 assert.equal(HOLE_GOALS.length,200);
 assert.equal(new Set(HOLE_GOALS.map(g=>g.id)).size,200);
 assert.equal(new Set(HOLE_GOALS.map(g=>g.title+'|'+g.detail)).size,200);
 const used=new Set();
 for(let i=1;i<200;i++){
  const id=i.toString(16).padStart(32,'0');
  const g=getHoleGoal(id,hole);
  assert.equal(g,getHoleGoal(id,{...hole,pin:[...hole.pin]}));
  assert.notEqual(g.family,'sand');
  assert.notEqual(getHoleGoal(id,{...hole,par:3}).family,'tee');
  used.add(g.id);
 }
 assert(used.size>50);
 assert(Array.from({length:18},(_,number)=>getHoleGoal('a'.repeat(32),{...hole,number:number+1}).id).some((g,i,arr)=>i>0&&g!==arr[0]));
 assert(Array.from({length:250},(_,i)=>getHoleGoal(i.toString(16).padStart(32,'0'),{...hole,bunkers:[[0,0,9,9]]})).some(g=>g.family==='sand'));
 assert.equal(getHoleGoal('lobby',hole),null);
});

test('scores must hole out, recovery uses the finishing lie, and putting requires the putter',()=>{
 const score=byId('score:0'),sand=byId('recover:sand:short:0'),putt=byId('putt:2:0');
 const build={from:[-4,42],landing:[0,56],end:[0,61],result:'stopped',strokes:3};
 assert.equal(shotMeetsHoleGoal(score,build,hole,wedge,lieAt),false);
 assert.equal(shotMeetsHoleGoal(score,{...build,end:hole.pin,result:'holed',strokes:4},hole,putter,lieAt),true);
 assert.equal(shotMeetsHoleGoal(score,{...build,end:hole.pin,result:'holed',strokes:5},hole,putter,lieAt),false);
 assert.equal(shotMeetsHoleGoal(sand,build,hole,wedge,lieAt),true);
 assert.equal(shotMeetsHoleGoal(sand,{...build,end:[-2,70]},hole,wedge,lieAt),false);
 assert.equal(shotMeetsHoleGoal(sand,{...build,penalty:true},hole,wedge,lieAt),false);
 const onGreen={...build,from:[0,97],end:hole.pin,result:'holed'};
 assert.equal(shotMeetsHoleGoal(putt,onGreen,hole,wedge,lieAt),false);
 assert.equal(shotMeetsHoleGoal(putt,onGreen,hole,putter,lieAt),true);
});

test('verified own replays award 250 once per seat and hole, including duplicate replay and career reset',()=>{
 const data=new Map(),storage={get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const roundId='c'.repeat(32),s={courseId:hole.courseId,hole:hole.number,phase:'replay',turn:11,prize:{roundId},players:[{id:alice},{id:bob}]};
 const own={from:[0,98],end:hole.pin,strokes:4,result:'holed',clubId:'putter',playerId:alice};
 const other={...own,playerId:bob,strokes:5};
 const opts={hole,clubById:()=>putter,lieAt,goal:byId('score:0')};
 const apply=(state=s,id=alice,epoch)=>recordMultiplayerShotRewards(storage,'agm.',epoch,{shots:[other,own],...state},id,opts);
 assert.deepEqual(apply({...s,phase:'planning'}),[]);
 assert.deepEqual(apply(s,bob),[]);
 assert.equal(apply().find(a=>a.kind==='challenge').amount,HOLE_GOAL_REWARD);
 assert.equal(apply({...s,turn:12}).find(a=>a.kind==='challenge').newCredit,false);
 assert.equal(localShotRewardTotal(storage,'agm.',undefined,roundId,alice),450);
 assert.equal(localShotRewardTotal(storage,'agm.',undefined,roundId,bob),0);
 assert.equal(hasMultiplayerHoleGoalReward(storage,'agm.',undefined,roundId,alice,hole.number),true);
 assert.equal(hasMultiplayerHoleGoalReward(storage,'agm.','fresh',roundId,alice,hole.number),false);
});
