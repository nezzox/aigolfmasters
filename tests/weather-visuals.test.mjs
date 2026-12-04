import test from 'node:test';
import assert from 'node:assert/strict';
import {rainDrawPlan,createRainOverlay,makeWeatherPresentation,visualReveal} from '../weather-visuals.mjs';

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

test('weather introduction eases visual intensity without changing the exact authoritative snapshot',()=>{
 const dry=Object.freeze({side:5,tail:-1,rain:0,wet:.12,gust:.7});
 const rainy=Object.freeze({side:-1,tail:3,rain:.9,wet:.8,gust:.1});
 const weather=makeWeatherPresentation(dry);
 assert.equal(weather.sample(2000),dry);
 weather.set(rainy,2000,true);
 for(const key of ['side','tail','rain','wet'])assert.equal(weather.sample(2000)[key],dry[key]);
 assert(weather.sample(2240).rain<.08);
 assert.equal(weather.sample(2750).rain,.45);
 assert(weather.sample(3200).rain<rainy.rain);
 assert.equal(weather.sample(3500),rainy);
 assert.equal(weather.sample(50_000),rainy,'weather remains completely steady for the rest of play');
 weather.set(dry,50_100,false);
 assert.equal(weather.sample(50_100),dry,'reconnect displays the hole snapshot immediately');
 assert.equal(dry.wet,.12);assert.equal(rainy.rain,.9);
});

test('the first loaded panorama frame still looks like its fallback, then reveals smoothly',()=>{
 assert.equal(visualReveal(15_000,Infinity,1200),0);
 assert.equal(visualReveal(15_000,15_000,1200),0);
 assert(visualReveal(15_100,15_000,1200)<.025);
 assert.equal(visualReveal(15_600,15_000,1200),.5);
 assert.equal(visualReveal(18_000,15_000,1200),1);
});
