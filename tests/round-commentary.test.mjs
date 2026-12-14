import test from 'node:test';
import assert from 'node:assert/strict';
import * as selectors from '../golf-render-lab/commentary-lines.mjs';
import {startStrokeCommentary,liveMultiplayerStroke} from '../round-commentary.mjs';

const setup={from:[0,0],pin:[0,12],fromLie:'fairway',putter:false};
const run={frames:[{time:0},{time:150},{time:315}],events:[{frame:1,kind:'impact',surface:'green'}],end:[0,10],result:'stopped'};
function makeAudio(enabled=true){
 const heard=[];
 return {enabled,heard,play:(category,options)=>heard.push({category,options}),stop:()=>heard.push({category:'stop'})};
}
test('only observed first impact and settled outcome narrate, each once',()=>{
 const audio=makeAudio(),s=startStrokeCommentary(audio,selectors,setup);
 s.observe(run,149);assert.deepEqual(audio.heard,[]);
 s.observe(run,150);s.observe(run,170);
 s.finish(run,'green');s.finish(run,'green');
 assert.deepEqual(audio.heard,[
  {category:'landing_green',options:{urgent:false,followups:[]}},
  {category:'green',options:{urgent:false,followups:['cup_2']}}
 ]);
});
test('opt-in, paused or interrupted shots cannot replay stale narration',()=>{
 assert.equal(startStrokeCommentary(makeAudio(false),selectors,setup),null);
 assert.equal(startStrokeCommentary(makeAudio(),selectors,setup,{eligible:false}),null);
 const audio=makeAudio(),s=startStrokeCommentary(audio,selectors,setup);
 s.interrupt();s.observe(run,160);s.finish(run,'green');s.interrupt();
 assert.deepEqual(audio.heard,[{category:'stop'}]);
});
test('only a fresh live authoritative network transition is eligible',()=>{
 const previous={phase:'planning',turn:3,hole:1,code:'R0OM12',prize:{roundId:'abc'}};
 const next={...previous,phase:'replay'};
 assert.equal(liveMultiplayerStroke(previous,next,{online:true}),true);
 for(const [prior,current,options] of [
  [null,next,{online:true}],[next,next,{online:true}],[previous,next,{online:false}],
  [previous,next,{online:true,paused:true}],[previous,{...next,turn:4},{online:true}],
  [previous,{...next,prize:{roundId:'other'}},{online:true}]
 ])assert.equal(liveMultiplayerStroke(prior,current,options),false);
});
test('finish uses actual outcome with priority over the resting lie',()=>{
 const audio=makeAudio(),s=startStrokeCommentary(audio,selectors,setup);
 s.finish({...run,result:'water'},'fairway');
 assert.equal(audio.heard[0].category,'water');
});
test('commentator failures cannot interrupt stroke lifecycle',()=>{
 const audio={enabled:true,play(){throw Error('audio not ready');},stop(){throw Error('audio context gone');}};
 const s=startStrokeCommentary(audio,selectors,setup);
 assert.doesNotThrow(()=>s.observe(run,151));
 assert.doesNotThrow(()=>s.interrupt());
 assert.doesNotThrow(()=>s.finish(run,'green'));
});
