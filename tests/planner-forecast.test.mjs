import test from 'node:test';
import assert from 'node:assert/strict';
import {shotMapTrack} from '../planner.mjs';
import {selectHole,pin,surface,loadCourse} from '../course.mjs';
import {clubs,simulate} from '../golf.mjs';
import {forecastShot} from '../shot-forecast.mjs';
import {shotPhysicalPoint} from '../shot-distance.mjs';

const f=(x,z,phase)=>({x,z,phase});
test('minimap preserves bends and bounces instead of joining landing and stop with a chord',()=>{
 const frames=[f(0,0,'flight'),f(2,3,'flight'),f(2,4,'contact'),f(5,5,'roll'),f(6,5,'contact'),f(5,7,'rest')];
 assert.deepEqual(shotMapTrack({frames,landing:[2,4],end:[5,7]},false),{
  flight:[[0,0],[2,3],[2,4]],roll:[[2,4],[5,5],[6,5],[5,7]],landing:[2,4],stop:[5,7],
 });
 assert.deepEqual(shotMapTrack({frames:frames.slice(2),landing:[2,4],end:[90,92]},true),{
  flight:[],roll:[[2,4],[5,5],[6,5],[5,7]],landing:null,stop:[5,7],
 }); // A penalty drop is not a physical stop.
 const airborne=[f(0,0,'flight'),f(1,2,'flight')];
 assert.deepEqual(shotMapTrack({frames:airborne},false),{flight:[[0,0],[1,2]],roll:[],landing:null,stop:[1,2]});
});

test('Copper Spires putting trace follows the simulated contour and each golfer gets their own finish bound',async()=>{
 const course=await loadCourse('copper-spires');
 selectHole(11,course.id);
 try{
  const from=[pin[0]+10,pin[1]],target=[...pin];
  assert.equal(surface(...from),'green');
  const spec={from,target,club:clubs[4],curve:0,spin:0,pace:1,weather:{side:0,tail:0,wet:0}};
  const strong={power:20,control:160,curve:10,spin:5},weak={...strong,control:20};
  const nominal=simulate({...spec,skills:strong});
  const track=shotMapTrack(nominal,true);
  assert.deepEqual(track.roll,nominal.frames.map(({x,z})=>[x,z]));
  assert(Math.max(...track.roll.map(p=>Math.abs(p[1]-target[1])))>1);
  const a=await forecastShot({...spec,skills:strong},{budgetMs:250});
  const b=await forecastShot({...spec,skills:weak},{budgetMs:250});
  assert.deepEqual(track.stop,a.finishRing.center);
  assert(a.finishRing.radius<b.finishRing.radius);
  for(const [skills,result] of [[strong,a],[weak,b]]){
   for(let outcomeIndex=0;outcomeIndex<result.samples;outcomeIndex++){
    const p=shotPhysicalPoint(simulate({...spec,skills,outcomeIndex}));
    assert.deepEqual(result.stops[outcomeIndex],p);
    assert(Math.hypot(p[0]-result.finishRing.center[0],p[1]-result.finishRing.center[1])<=result.finishRing.radius+1e-8);
   }
  }
 }finally{selectHole(1);}
});
