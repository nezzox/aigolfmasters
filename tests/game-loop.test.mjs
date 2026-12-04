import test from 'node:test';
import assert from 'node:assert/strict';
import {startGameLoop,makePresentationPacer} from '../game-loop.mjs';

function harness(){
 const page=Object.assign(new EventTarget(),{hidden:false,focused:true,hasFocus(){return this.focused;}});
 const events=new EventTarget(),frames=new Map(),timers=new Map(),ticks=[];
 let clock=0,id=0;
 const stop=startGameLoop((time,state)=>ticks.push({time,...state}),{
  page,events,now:()=>clock,requestFrame:fn=>{frames.set(++id,fn);return id;},cancelFrame:k=>frames.delete(k),
  scheduleTimer:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},cancelTimer:k=>timers.delete(k),
 });
 function step(queue,time){
  clock=time;
  const [key,value]=queue.entries().next().value;
  queue.delete(key);
  (value.fn??value)();
  return ticks.at(-1);
 }
 const blur=()=>{page.focused=false;events.dispatchEvent(new Event('blur'));};
 const focus=()=>{page.focused=true;events.dispatchEvent(new Event('focus'));};
 const visibility=hidden=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'));};
 return {step,frames,timers,ticks,blur,focus,visibility,stop};
}

test('visible foreground frames and a blurred watchdog never update the same slot twice',()=>{
 const h=harness();
 assert.equal(h.frames.size,1);assert.equal(h.timers.size,0);
 assert.deepEqual(h.step(h.frames,16),{time:16,hidden:false,background:false,catchUp:false,staleCues:false});
 const oldFrame=h.frames.values().next().value;
 h.blur();
 assert.equal(h.frames.size,1);assert.equal(h.timers.size,1);
 assert.equal(h.timers.values().next().value.delay,125);
 oldFrame();
 assert.equal(h.ticks.length,1);
 const canceledTimer=h.timers.values().next().value.fn;
 assert.deepEqual(h.step(h.frames,32),{time:32,hidden:false,background:true,catchUp:true,staleCues:false});
 canceledTimer();
 assert.equal(h.ticks.length,2);
 const canceledFrame=h.frames.values().next().value;
 assert.deepEqual(h.step(h.timers,980),{time:980,hidden:false,background:true,catchUp:true,staleCues:true});
 canceledFrame();
 assert.equal(h.ticks.length,3);
 h.focus();
 assert.equal(h.frames.size,1);assert.equal(h.timers.size,0);
 assert.equal(h.step(h.frames,996).catchUp,true);
 assert.equal(h.step(h.frames,1012).catchUp,false);
 h.stop();
 assert.equal(h.frames.size,0);assert.equal(h.timers.size,0);
});

test('hidden tabs use only timers and resume real elapsed time even if no timer fired',()=>{
 const h=harness();
 h.step(h.frames,20);
 h.blur();h.visibility(true);
 assert.equal(h.frames.size,0);assert.equal(h.timers.size,1);
 assert.equal(h.timers.values().next().value.delay,0);
 const wake=h.step(h.timers,256);
 assert.deepEqual(wake,{time:256,hidden:true,background:true,catchUp:true,staleCues:true});
 h.visibility(false);h.focus();
 assert.equal(h.timers.size,0);
 assert.deepEqual(h.step(h.frames,65_256),{time:65_256,hidden:false,background:false,catchUp:true,staleCues:true});
 assert.equal(h.step(h.frames,65_272).catchUp,false);
 h.visibility(true);h.visibility(false);
 assert(h.step(h.frames,125_272).catchUp,'no intermediate timer is required to remember background elapsed time');
 h.stop();
});

test('standing presentations align with every other 60Hz refresh, never producing a catch-up burst',()=>{
 const clock=makePresentationPacer();
 const events=[];
 for(let i=0;i<60;i++)if(clock.due(i*1000/60+Math.sin(i)*.27,'standing'))events.push(i);
 assert.deepEqual(events,Array.from({length:30},(_,i)=>i*2));
 assert.equal(clock.due(5000,'standing'),true);
 assert.equal(clock.due(5016.66,'standing'),false);
 assert.equal(clock.due(5016.66,'moving'),true);
 assert.equal(clock.due(5033.32,'moving'),true);
 clock.reset();
 assert.equal(clock.due(9000,'standing'),true);
});

test('urgent stationary content paints immediately without making the following refresh paint twice',()=>{
 const clock=makePresentationPacer();
 assert.equal(clock.due(0,'standing'),true);
 assert.equal(clock.due(16.66,'standing',true),true);
 assert.equal(clock.due(33.32,'standing'),false);
 assert.equal(clock.due(50,'standing'),true);
 assert.equal(clock.due(52,'backdrop'),true);
 assert.equal(clock.due(94,'backdrop'),false);
});
