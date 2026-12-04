import test from 'node:test';
import assert from 'node:assert/strict';
import {rainDrawPlan,createRainOverlay} from '../weather-visuals.mjs';

test('visual rain stays off in dry or invalid views and intensity is bounded across screen sizes',()=>{
 for(const r of [0,.001,.017,NaN,Infinity,-1])assert.equal(rainDrawPlan(r,1920,1080),null);
 assert.equal(rainDrawPlan(.8,0,320),null);
 for(const [w,h] of [[320,740],[1920,1080],[6800,1100],[3840,2160]]){
  const light=rainDrawPlan(.23,w,h),heavy=rainDrawPlan(.91,w,h);
  assert(heavy.count>light.count&&heavy.amount>light.amount);
  assert(heavy.count<350&&light.count>=53);
  assert.deepEqual(rainDrawPlan(.62,w,h),rainDrawPlan(.62,w,h));
 }
});

test('one rain draw uses actual crosswind, and the dry branch has no GL work',()=>{
 const calls=[],gl=Object.fromEntries(['useProgram','bindVertexArray','uniform2f','uniform1f',
  'disable','enable','blendFunc','drawArraysInstanced'].map(k=>[k,(...args)=>calls.push([k,...args])]));
 Object.assign(gl,{createVertexArray:()=>7,getUniformLocation:(p,key)=>key,BLEND:12,DEPTH_TEST:13,SRC_ALPHA:14,
  ONE_MINUS_SRC_ALPHA:15,TRIANGLE_STRIP:16});
 const draw=createRainOverlay(gl,()=>9);
 assert.equal(calls.length,0);
 draw({width:944,height:510,rain:0,clock:1030,crosswind:7});
 assert.equal(calls.length,0);
 draw({width:944,height:510,rain:.91,clock:1030,crosswind:-60});
 assert.deepEqual(calls.filter(([k,...a])=>k==='drawArraysInstanced'),[['drawArraysInstanced',16,0,4,rainDrawPlan(.91,944,510).count]]);
 assert(calls.some(([k,id,value])=>k==='uniform1f'&&id==='tilt'&&value===-.61));
 assert.deepEqual(calls.at(-1),['disable',12]);
});
