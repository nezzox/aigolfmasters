import test from 'node:test';
import assert from 'node:assert/strict';
import {servoProfile,makeRobotServo} from '../robot-servo.mjs';

test('servo has distinct load pulses with silence at reversal, strike exit and rest',()=>{
 const full=t=>servoProfile('full',t),putt=t=>servoProfile('putt',t);
 assert(full(.32).level>full(.12).level);
 assert.equal(full(.5).level,0);
 assert(full(.633).level>.90 && full(.633).hz<360);
 assert(full(.66).level>.60);
 assert.equal(full(.71).level,0);
 assert(full(.76).level>0);
 assert.equal(full(.98).level,0);
 assert(putt(.65).level<.26 && putt(.65).level>0);
 assert.equal(putt(.50).level,0);
 assert.equal(servoProfile('pickup',.48).level,0);
 assert.equal(servoProfile('idle',.4).level,0);
 assert.equal(full(0).level,0);
 assert.equal(full(1).level,0);
});

test('one gearmotor and one texture source across frames, with brief gaps and a fail-safe fade',()=>{
 const params=[],sources=[];
 const param=()=>{const p={value:0,events:[],cancelAndHoldAtTime(t){this.events.push(['hold',t]);},
  setTargetAtTime(v,t,tc){this.events.push([v,t,tc]);}};params.push(p);return p;};
 const node=props=>({...props,connect(){},disconnect(){}});
 const source=props=>{const s=node({...props,starts:[],stops:[],start(t){this.starts.push(t);},stop(t){this.stops.push(t);}});sources.push(s);return s;};
 const ctx={state:'running',currentTime:0,createGain:()=>node({gain:param()}),
  createBiquadFilter:()=>node({frequency:param(),Q:param()}),
  createOscillator:()=>source({frequency:param(),setPeriodicWave(){}}),
  createBufferSource:()=>source({}),createPeriodicWave:()=>({})};
 const v=makeRobotServo(ctx,{},{});v.tick('full',0);assert.equal(sources.length,0);
 for(let i=1;i<30;i++){ctx.currentTime=i*.04;v.tick('full',i/50);}
 assert.equal(sources.length,2);assert(sources.every(x=>x.starts.length===1));
 assert.equal(params[0].events.at(-1)[0],0);
 assert(params[0].events.at(-1)[1]>ctx.currentTime);
 ctx.currentTime=1.25;v.tick('full',.5);
 assert.equal(params[0].events.at(-2)[0],0);
 ctx.currentTime=1.35;v.tick('full',.633);
 assert(params[0].events.at(-2)[0]>.19);
 assert.equal(sources.length,2);
 ctx.currentTime=1.5;v.stop();assert(sources.every(x=>x.stops.length===1));
 v.stop();assert(sources.every(x=>x.stops.length===1));
});
