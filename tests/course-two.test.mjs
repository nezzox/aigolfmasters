import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../course.mjs';
import {clubs,simulate} from '../golf.mjs';

test('Dyke switches the playable course and its hazards, and Burn is reversible', () => {
 const original={tee:C.tee,pin:C.pin,bounds:C.bounds,water:C.burnZ(0),toGreen:C.height(...C.pin)};
 try{
  C.selectHole(2);
  const {number,name,par,length,hasBurn}=C.currentHole;
  assert.deepEqual({number,name,par,length,hasBurn},{number:2,name:'Dyke',par:4,length:413,hasBurn:false});
  assert.equal(C.surface(...C.tee),'tee');
  assert.equal(C.surface(...C.pin),'green');
  assert(Math.abs(Math.hypot(C.pin[0]-C.tee[0],C.pin[1]-C.tee[1])-413)<1);
  assert.equal(C.surface(-18,280),'sand');
  assert.equal(C.surface(44,407),'sand');
  assert.equal(C.surface(49,424),'sand');
  assert(C.height(-18,280)<C.height(-26,280)-.5);
  assert.equal(C.surface(62,171),'heavy');
  assert.equal(C.surface(93,171),'out');
  assert(!Number.isFinite(C.burnZ(0)));
  for(let z=50;z<401;z+=10)
   assert.equal(C.surface(C.dykeFairway(z),z),'fairway');
 }finally{C.selectHole(1);}
 assert.deepEqual(C.tee,original.tee);assert.deepEqual(C.pin,original.pin);assert.deepEqual(C.bounds,original.bounds);
 assert.equal(C.surface(0,original.water),'water');
 assert.equal(C.height(...C.pin),original.toGreen);
});

test('Cheape’s bunker kills roll without adding a stroke penalty and allows escape', () => {
 C.selectHole(2);
 try{
  const hit=(from,target)=>simulate({from,target,club:clubs[3],spin:0,curve:0,
    skills:{power:13,control:13,curve:12,spin:12},weather:{side:0,tail:0,wet:0}});
  const bunker=hit([-18,250],[-18,280]),fairway=hit([16,250],[16,280]);
  const roll=shot=>Math.hypot(shot.end[0]-shot.landing[0],shot.end[1]-shot.landing[1]);
  assert.equal(bunker.result,'stopped');
  assert.equal(bunker.events[0].surface,'sand');
  assert.equal(C.surface(...bunker.end),'sand');
  assert(roll(bunker)<roll(fairway)*.45);
  const escape=hit(bunker.end,[0,318]);
  assert.equal(escape.result,'stopped');
  assert.equal(C.surface(...escape.end),'fairway');
 }finally{C.selectHole(1);}
});
