import test from 'node:test';
import assert from 'node:assert/strict';
import {holeResult,roundTotal,scoreLabel} from '../round.mjs';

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
