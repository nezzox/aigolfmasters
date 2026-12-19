import test from 'node:test';
import assert from 'node:assert/strict';
import {surface,selectHole,pin,currentHole} from '../course.mjs';
import {clubLieProfile,maxCarry,simulate} from '../golf.mjs';
import {clubById,starterClubs,shopClubs} from '../equipment.mjs';
import {forecastShot} from '../shot-forecast.mjs';
import {clubLieProfile as previous,simulate as previousShot,maxCarry as previousCarry} from '../releases/true-courses-79.11/golf.mjs';
import {selectHole as previousHole} from '../releases/true-courses-79.11/course.mjs';
import {shotPhysicalPoint} from '../shot-distance.mjs';

const skills={power:20,control:15,curve:10,spin:5},weather={side:0,tail:0,wet:0};
const clubs=[...starterClubs,...shopClubs];
const within=(value,min,max,label)=>assert(value>=min&&value<=max,`${label}: ${value} not in [${min}, ${max}]`);
test('recovery shots become moderately shorter and less accurate without changing good lies or putts',()=>{
 for(const club of clubs)for(const lie of ['tee','fairway','green','gravel','rough','heavy','sand']){
  const now=clubLieProfile(club,lie),before=previous(club,lie);
  if(!club.loft||!['rough','heavy','sand'].includes(lie))assert.deepEqual(now,before);
  else{
   within(now.carry/before.carry,.92,.96,club.id+'/'+lie+' carry');
   within(now.spread/before.spread,1.07,1.13,club.id+'/'+lie+' spread');
   assert.equal(now.launch,before.launch);
  }
  assert.deepEqual(clubLieProfile(club,lie,false),previous(club,lie,false));
 }
 assert(clubLieProfile(clubById('starter/wedge-sw'),'sand').carry>
  clubLieProfile(clubById('starter/wedge-pw'),'sand').carry);
});

test('rough, heavy rough and bunker targets and estimates use the same tougher recovery rules',async()=>{
 selectHole(2);previousHole(2);
 const bunker=currentHole.bunkers.find(p=>surface(p[0],p[1])==='sand').slice(0,2);
 const locate=lie=>{
  for(let z=70;z<300;z+=2)for(let x=-44;x<65;x+=2)if(surface(x,z)===lie)return [x,z];
  throw Error('Could not find '+lie);
 };
 const sw=clubById('starter/wedge-sw'),iron=clubById('starter/iron-7');
 for(const [lie,from,club] of [['rough',locate('rough'),iron],['heavy',locate('heavy'),sw],['sand',bunker,sw]]){
  assert.equal(surface(...from),lie);
  const oldRange=previousCarry(from,club,skills,weather),range=maxCarry(from,club,skills,weather);
  within(range/oldRange,.92,.96,lie+' playable range');
  const spec={from,target:[from[0],from[1]+range*.55],club,spin:0,curve:0,skills,weather,seed:0};
  const shot=simulate(spec),old=previousShot(spec);
  assert(shot.dispersion.lateral>old.dispersion.lateral);
  assert(shot.dispersion.longitudinal>old.dispersion.longitudinal);
  const forecast=await forecastShot(spec,{budgetMs:250});
  assert.equal(forecast.samples,96);
  assert.deepEqual(forecast.finishRing.center,shotPhysicalPoint(shot,false));
  assert.deepEqual(forecast.ring.center,shotPhysicalPoint(shot,true));
 }
 const putt={from:[pin[0]+1.5,pin[1]+1],target:[...pin],club:clubById('starter/putter'),spin:0,curve:0,pace:1,skills,weather,seed:99};
 assert.deepEqual(simulate(putt),previousShot(putt));
});
