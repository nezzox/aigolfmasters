import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin,surface,height,burnZ} from '../course.mjs';
import {clubs,limitTarget,simulate,validBuild,maxCarry} from '../golf.mjs';
const skills={power:20,control:15,curve:10,spin:5};
const calm={side:0,tail:0,wet:0};
const play=(opts={})=>simulate({from:tee,target:[0,175],club:clubs[0],spin:0,curve:0,skills,weather:calm,...opts});
test('start allocation has exactly 50 integer steps',()=>{
 assert(validBuild(skills)); assert(!validBuild({...skills,power:21})); assert(!validBuild({...skills,power:-1,spin:26}));
});
test('course positions have plausible surfaces',()=>{
 assert.equal(surface(...tee),'tee'); assert.equal(surface(...pin),'green'); assert.equal(surface(0,burnZ(0)),'water');assert.equal(surface(12,168),'fairway');assert(Number.isFinite(height(...pin)));
});
test('target is constrained by club, skill, wind and curve',()=>{
 const l=maxCarry(tee,clubs[0],skills,calm,0);
 assert(Math.abs(limitTarget(tee,[0,700],l)[1]-tee[1]-l)<1e-8);
 assert(maxCarry(tee,clubs[0],skills,calm,45)<l);
 assert(maxCarry(tee,clubs[0],{...skills,power:200},calm,0)>l);
});
test('dry and wet shots have same carry, different post-landing roll',()=>{
 const dry=play(), wet=play({weather:{...calm,wet:1}});
 assert.deepEqual(dry.landing,wet.landing); assert(dry.end[1]>wet.end[1]+2); assert(dry.frames.some(f=>f.y>10));
});
test('draw/fade curves while aiming for the same landing area',()=>{
 const s=play({curve:40}); assert(s.frames.some(f=>Math.abs(f.x)>4)); assert(Math.abs(s.landing[0])<0.7);
});
test('Burn gives a penalty and playable relief',()=>{
 const s=play({target:[0,burnZ(0)],from:[0,265],club:clubs[2]}); assert.equal(s.result,'water'); assert.notEqual(surface(...s.end),'water');
});
test('short putt can be holed',()=>{
 const s=play({from:[pin[0],pin[1]-3],target:[pin[0],pin[1]+1],club:clubs.at(-1)});
 assert.equal(s.result,'holed');
});
test('replays are deterministic for the same committed shot',()=>assert.deepEqual(play({seed:63}),play({seed:63})));
