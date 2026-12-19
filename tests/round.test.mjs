import test from 'node:test';
import assert from 'node:assert/strict';
import {holeRating,holeResult,roundTotal,scoreLabel,validCheckpoint,ROUND_OPTIONS} from '../round.mjs';

test('two different holes keep independent scores and add to the round total',()=>{
 const burn=holeResult({number:1,name:'Burn',par:4},5);
 const dyke=holeResult({number:2,name:'Dyke',par:4},3);
 assert.deepEqual(roundTotal([burn]),{strokes:5,par:4,score:1,reward:0});
 assert.deepEqual(roundTotal([burn,dyke]),{strokes:8,par:8,score:0,reward:300});
 assert.deepEqual([burn.name,dyke.name],['Burn','Dyke']);
});

test('par and score presentation do not assume every hole has par four',()=>{
 const ace=holeResult({number:3,name:'Test',par:3},1);
 assert.deepEqual([ace.rating,ace.reward,ace.score],['Hole in one',400,-2]);
 assert.deepEqual([scoreLabel(0),scoreLabel(2),scoreLabel(-1)],['E','+2','−1']);
});

test('round selector has all four lengths and a resume checkpoint preserves played holes',()=>{
 const holes=Array.from({length:18},(_,i)=>({number:i+1,name:'Hole '+(i+1),par:4,bounds:[-50,50,-15,390]}));
 const results=holes.slice(0,17).map((hole,i)=>holeResult(hole,i%2?3:5));
 const saved={number:18,length:18,ball:[10,23],count:1,results,season:0xffffffff,elapsed:154221};
 assert.deepEqual(ROUND_OPTIONS,[6,9,12,18]);
 assert.equal(validCheckpoint(saved,holes),true);
 assert.equal(validCheckpoint({...saved,ball:[90,23]},holes),false);
 assert.equal(validCheckpoint({...saved,number:17},holes),false);
 assert.equal(validCheckpoint({...saved,length:9},holes),false);
 assert.equal(validCheckpoint({...saved,results:[...results.slice(0,16),{...results.at(-1),score:99}]},holes),false);
 assert.deepEqual(roundTotal([...results,holeResult(holes[17],4)]),{strokes:73,par:72,score:1,reward:2600});
});

test('legacy rounds keep already-paid scores and mixed old/new results validate without repricing',()=>{
 const holes=Array.from({length:6},(_,i)=>({number:i+1,name:'Hole '+(i+1),par:4,bounds:[-50,50,-15,390]}));
 const old=(index,strokes,reward)=>{const {landingRewards,...result}=holeResult(holes[index],strokes);return {...result,reward};};
 const results=[old(0,4,175),old(1,2,500),old(2,1,750),holeResult(holes[3],4,75)];
 const saved={number:5,length:6,ball:[10,23],count:1,results,season:52,elapsed:1542,landingRewards:25};
 assert.equal(validCheckpoint(saved,holes),true);
 assert.equal(roundTotal(results).reward,1700);
 assert.equal(validCheckpoint({...saved,landingRewards:100},holes),false);
 assert.equal(validCheckpoint({...saved,landingRewards:1},holes),false);
 assert.equal(validCheckpoint({...saved,results:[...results.slice(0,3),{...results[3],reward:200}]},holes),false);
 assert.equal(validCheckpoint({...saved,results:[...results.slice(0,3),{...results[3],landingRewards:225}]},holes),false);
});

test('scoring bonuses add to, rather than replace, placement rewards',()=>{
 const h={number:1,name:'Five',par:5};
 assert.deepEqual([6,5,4,3,2,1].map(strokes=>holeResult(h,strokes).reward),[0,200,300,400,500,600]);
 const result=holeResult(h,4,125);
 assert.equal(result.landingRewards,125);
 assert.equal(result.reward,425);
});

test('hole ratings cover exceptional, under, even and over-par finishes',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9].map(n=>holeRating(4,n)),
  ['Hole in one','Eagle','Birdie','Par','Bogey','Double bogey','Triple bogey','Quadruple bogey','5 over par']);
 assert.equal(holeRating(5,2),'Albatross');
 assert.equal(holeRating(6,2),'Condor');
 assert.equal(holeRating(7,2),'5 under par');
 assert.equal(holeResult({number:9,name:'Practice',par:4},6).rating,'Double bogey');
});

test('solo sections preserve physical hole numbers and reject scores from the wrong six',()=>{
 const holes=Array.from({length:18},(_,i)=>({number:i+1,name:'Hole '+(i+1),par:4,bounds:[-50,50,-15,390]}));
 for(const firstHole of [1,7,13]){
  const saved={number:firstHole+5,firstHole,length:6,ball:[10,23],count:1,
   results:holes.slice(firstHole-1,firstHole+4).map(h=>holeResult(h,4)),season:52,elapsed:1542};
  assert.equal(validCheckpoint(saved,holes),true);
  assert.equal(validCheckpoint({...saved,number:firstHole+6},holes),false);
  assert.equal(validCheckpoint({...saved,firstHole:firstHole+1},holes),false);
  assert.equal(validCheckpoint({...saved,results:holes.slice(firstHole,firstHole+5).map(h=>holeResult(h,4))},holes),false);
 }
});
