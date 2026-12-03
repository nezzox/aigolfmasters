import test from 'node:test';
import assert from 'node:assert/strict';
import {holeResult,roundTotal,scoreLabel,validCheckpoint,ROUND_OPTIONS} from '../round.mjs';

test('two different holes keep independent scores and add to the round total',()=>{
 const burn=holeResult({number:1,name:'Burn',par:4},5);
 const dyke=holeResult({number:2,name:'Dyke',par:4},3);
 assert.deepEqual(roundTotal([burn]),{strokes:5,par:4,score:1,reward:0});
 assert.deepEqual(roundTotal([burn,dyke]),{strokes:8,par:8,score:0,reward:300});
 assert.deepEqual([burn.name,dyke.name],['Burn','Dyke']);
});

test('par and score presentation do not assume every hole has par four',()=>{
 const ace=holeResult({number:3,name:'Test',par:3},1);
 assert.deepEqual([ace.rating,ace.reward,ace.score],['Hole in one',500,-2]);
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
 assert.deepEqual(roundTotal([...results,holeResult(holes[17],4)]),{strokes:73,par:72,score:1,reward:2575});
});
