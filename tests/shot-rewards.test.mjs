import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin,surface,OLD_COURSE_ID,currentHole} from '../course.mjs';
import {clubById,starterClubs} from '../equipment.mjs';
import {simulate} from '../golf.mjs';
import {shotTouchdownReward,recordMultiplayerShotRewards,localShotRewardTotal} from '../shot-rewards.mjs';

const starter={power:20,control:15,curve:10,spin:5},weather={side:0,tail:0,wet:0};
const hit=(from,target,club)=>simulate({from,target,club,spin:0,curve:0,skills:starter,weather});
const driver=starterClubs[0],wedge=starterClubs[2],putter=starterClubs.find(c=>c.slot==='putter');

test('only the first actual airborne touchdown earns a bonus, not a putt or finishing lie',()=>{
 assert.deepEqual(shotTouchdownReward(hit(tee,[0,175],driver),driver,tee,surface),
  {lie:'fairway',amount:25,label:'Fairway landing'});
 const near=[pin[0],pin[1]-45];
 assert.deepEqual(shotTouchdownReward(hit(near,pin,wedge),wedge,near,surface),
  {lie:'green',amount:50,label:'Green landing'});
 const puttFrom=[pin[0],pin[1]-3];
 const putt=hit(puttFrom,[pin[0],pin[1]+1],putter);
 assert.equal(putt.result,'holed');
 assert.equal(shotTouchdownReward(putt,putter,puttFrom,surface),null);
 assert.equal(shotTouchdownReward(hit(near,near,wedge),wedge,near,surface),null);
 const frames=[{x:0,z:0,phase:'air'},{x:1,z:0,phase:'contact'},{x:2,z:0,phase:'bounce'},{x:3,z:0,phase:'contact'},{x:4,z:0,phase:'roll'}];
 assert.equal(shotTouchdownReward({frames},wedge,[0,0],x=>x<2?'rough':'green'),null);
 assert.equal(shotTouchdownReward({frames},wedge,[0,0],x=>x<2?'fairway':'green').amount,25);
 assert.equal(shotTouchdownReward({frames},wedge,[0,0],x=>x<2?'tee':'fairway'),null);
});

function storageFake(){
 const data=new Map();
 return {get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}
const alice='a'.repeat(16),bob='b'.repeat(16),roundId='f'.repeat(32);
const mpState={courseId:OLD_COURSE_ID,phase:'replay',turn:7,hole:1,prize:{roundId},players:[{id:alice,ready:true},{id:bob}]};
const alGreen={playerId:alice,from:[pin[0],pin[1]-20],landing:pin,clubId:wedge.id,result:'holed',strokes:4};
const bobFairway={playerId:bob,from:tee,landing:[0,175],clubId:driver.id,result:'stopped',strokes:1};
const settle=(storage,shots,details={},id=alice,epoch)=>recordMultiplayerShotRewards(storage,'agm.',epoch,{...mpState,shots,...details},id,
 {hole:currentHole,clubById,lieAt:surface});

test('multiplayer awards only the authenticated own replay and each land/score receipt once',()=>{
 const storage=storageFake();
 const amounts=awards=>awards.map(x=>[x.kind,x.amount,x.saved,x.newCredit]);
 assert.deepEqual(amounts(settle(storage,[bobFairway,alGreen])),[['landing',50,true,true],['score',200,true,true]]);
 assert.deepEqual(amounts(settle(storage,structuredClone([bobFairway,alGreen]))),[['landing',50,true,false],['score',200,true,false]]);
 assert.equal(localShotRewardTotal(storage,'agm.',undefined,roundId,alice),250);
 assert.equal(localShotRewardTotal(storage,'agm.',undefined,roundId,bob),0);
 assert.deepEqual(amounts(settle(storage,[bobFairway,alGreen],{},bob)),[['landing',25,true,true]]);
 // Even an extra authoritative holed replay cannot re-award a hole score.
 assert.deepEqual(amounts(settle(storage,[alGreen],{turn:8})),[['landing',50,true,true],['score',200,true,false]]);
 assert.equal(localShotRewardTotal(storage,'agm.',undefined,roundId,alice),300);
 assert.equal(localShotRewardTotal(storage,'agm.'),325);
 assert.equal(localShotRewardTotal(storage,'agm.','fresh-career'),0);
 assert.deepEqual(amounts(settle(storage,[alGreen],{},alice,'fresh-career')),[['landing',50,true,true],['score',200,true,true]]);
 assert.equal(localShotRewardTotal(storage,'agm.','fresh-career'),250);
 assert.equal(localShotRewardTotal(storage,'agm.'),325);
});

test('multiplayer rejects score history, off-hole snapshots, missing IDs and imagined touchdowns',()=>{
 const storage=storageFake();
 for(const state of [{phase:'finished',players:[{id:alice,score:[4]}]},
  {phase:'planning'},{courseId:'oakmont'},{hole:2},{prize:{}},{turn:0},{players:null},{players:[{id:bob}]}])
   assert.deepEqual(settle(storage,[alGreen,bobFairway],state),[]);
 assert.deepEqual(settle(storage,[bobFairway]),[]);
 const alPutt={...alGreen,clubId:putter.id};
 assert.deepEqual(settle(storage,[alPutt]).map(a=>a.amount),[200]);
 const stillAir={...alGreen,landing:alGreen.from,result:'stopped'};
 assert.deepEqual(settle(storage,[stillAir],{turn:8}),[]);
 const noBank=settle(null,[alGreen]);
 assert(noBank.every(a=>!a.saved&&!a.newCredit));
 assert.equal(localShotRewardTotal(storage,'agm.'),200);
});
