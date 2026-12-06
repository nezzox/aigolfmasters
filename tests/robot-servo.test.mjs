import test from 'node:test';
import assert from 'node:assert/strict';
import {servoProfile,makeRobotServo} from '../robot-servo.mjs';

test('servo spins up on the backswing, eases at reversal, drives at impact and winds down',()=>{
 const full=t=>servoProfile('full',t),putt=t=>servoProfile('putt',t);
 assert(full(.32).level>full(.12).level);
 assert(full(.515).rpm<full(.40).rpm);
 assert(full(.64).level>.90&&full(.64).rpm>500);
 assert(full(.67).level>.70);
 assert(full(.94).level<.14);
 assert(full(.99).rpm<full(.75).rpm);
 assert(putt(.65).level<.40);
 assert.equal(servoProfile('idle',.4).level,0);
 assert.equal(full(0).level,0);
 assert.equal(full(1).level,0);
});

test('one continuous motor voice across frames, with a fade for throttled tabs',()=>{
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
 assert.equal(sources.length,4);assert(sources.every(x=>x.starts.length===1));
 assert.equal(params[0].events.at(-1)[0],0);
 assert(params[0].events.at(-1)[1]>ctx.currentTime);
 ctx.currentTime=1.5;v.stop();assert(sources.every(x=>x.stops.length===1));
 v.stop();assert(sources.every(x=>x.stops.length===1));
});
