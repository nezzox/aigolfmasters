import test from 'node:test';
import assert from 'node:assert/strict';
import {surface,selectHole,tee,height,pin,currentHole} from '../course.mjs';
import {clubs,clubLieProfile,maxCarry,simulate} from '../golf.mjs';
import {clubById,shopClubs} from '../equipment.mjs';
import {forecastShot} from '../shot-forecast.mjs';

const skills={power:20,control:15,curve:10,spin:5};
const weather={side:0,tail:0,wet:0};
const fairway=[12,168],deepRough=[-48,168];
const driver=clubById('starter/driver'),wood=clubById('starter/wood-3'),hybrid=clubById('starter/hybrid-4');
const sw=clubById('starter/wedge-sw'),putter=clubById('starter/putter');
const apex=shot=>Math.max(...shot.frames.filter(f=>f.phase==='air').map(f=>f.y-height(f.x,f.z)));
const play=(club,opts={})=>simulate({from:fairway,target:[12,225],club,spin:0,curve:0,skills,weather,...opts});
const reach=(pos,club,liePenalty=true)=>maxCarry(pos,club,skills,weather,0,liePenalty);

test('all fitted drivers keep normal tee range but lose clear range on fairway and worse lies',()=>{
 selectHole(1);
 assert.equal(surface(...fairway),'fairway');
 assert.equal(surface(...deepRough),'heavy');
 const fittedDrivers=[driver,...shopClubs.filter(x=>x.slot==='driver')];
 const woods=[wood,...shopClubs.filter(x=>x.slot==='wood-3')];
 for(const c of fittedDrivers){
  assert.equal(reach(tee,c),reach(tee,c,false));
  assert(reach(fairway,c)<reach(fairway,c,false)*.60);
  assert(reach(fairway,c)<Math.min(...woods.map(w=>reach(fairway,w))));
  assert(reach(deepRough,c)<reach(fairway,c)*.4);
 }
 assert.equal(reach(fairway,clubs[0]),reach(fairway,driver)); // old shape has only a name
 assert.deepEqual(clubLieProfile(driver,'fairway'),{carry:.55,spread:1.85,launch:.56});
 assert.deepEqual(clubLieProfile(driver,'fairway',false),{carry:.97,spread:1,launch:1});
 assert(reach(fairway,wood)>reach(fairway,hybrid)); // proper fairway distance specialist
 assert(reach(deepRough,hybrid)>reach(deepRough,wood));
});

test('bad driver contact produces a shorter, lower, less accurate shot, not a hard ban',()=>{
 selectHole(1);
 assert.deepEqual(play(driver,{from:tee,target:[0,146],seed:252}),
                 play(driver,{from:tee,target:[0,146],seed:252,liePenalty:false}));
 const newDeck=play(driver),oldDeck=play(driver,{liePenalty:false});
 assert(apex(newDeck)<apex(oldDeck)*.68);
 assert(newDeck.dispersion.lateral>oldDeck.dispersion.lateral*1.6);
 assert(newDeck.dispersion.longitudinal>oldDeck.dispersion.longitudinal*1.6);
 const maximal=play(driver,{target:[12,300]}),oldMax=play(driver,{target:[12,300],liePenalty:false});
 assert(Math.abs(maximal.landing[1]-fairway[1]-reach(fairway,driver))<1e-8);
 assert(oldMax.landing[1]-maximal.landing[1]>45);
 assert(maximal.frames.some(f=>f.phase==='air'));
 assert.deepEqual(play(driver,{seed:999}),play(driver,{seed:999}));
});

test('club families keep plausible options on green, rough, bunker and hardpan',()=>{
 selectHole(1);
 assert(reach(pin,putter)>reach(fairway,putter)*1.3);
 assert(reach(fairway,putter)>reach(deepRough,putter)*4);
 assert(clubLieProfile(hybrid,'rough').carry>clubLieProfile(wood,'rough').carry);
 assert(clubLieProfile(putter,'gravel').carry>clubLieProfile(putter,'rough').carry);
 selectHole(2);
 const bunker=currentHole.bunkers[0].slice(0,2);
 assert.equal(surface(...bunker),'sand');
 assert(reach(bunker,sw)>reach(bunker,driver)*1.6);
 assert(clubLieProfile(sw,'sand').launch>clubLieProfile(wood,'sand').launch);
 assert(reach(bunker,putter)<3);
 for(const c of [driver,wood,hybrid,sw,putter])assert(reach(bunker,c)>0); // sensible penalty, not a ban
});

test('shot odds reflect the same off-tee dispersion and allow exact legacy rules',async()=>{
 selectHole(1);
 const spec={from:fairway,target:[12,225],spin:0,curve:0,skills,weather};
 const actual=await forecastShot({...spec,club:driver},{budgetMs:250});
 const fairwayWood=await forecastShot({...spec,club:wood},{budgetMs:250});
 const original=await forecastShot({...spec,club:driver,liePenalty:false},{budgetMs:250});
 assert(actual.chance+10<fairwayWood.chance);
 assert(actual.chance+10<original.chance);
});
