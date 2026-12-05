import test from 'node:test';
import assert from 'node:assert/strict';
import {tee,pin} from '../course.mjs';
import {starterClubs} from '../equipment.mjs';
import {maxCarry,simulate} from '../golf.mjs';
import {forecastShot} from '../shot-forecast.mjs';
import {simulate as before,maxCarry as previousRange} from '../releases/true-courses-35/golf.mjs';

const club=slot=>starterClubs.find(c=>c.slot===slot);
const skills={power:13,control:13,curve:12,spin:12};
const weather={side:0,tail:0,wet:0};
const aim=(slot,ratio=1)=>{
 const selected=club(slot),reach=maxCarry(tee,selected,skills,weather)*ratio;
 return {from:tee,target:[tee[0],tee[1]+reach],club:selected,skills,weather,spin:0,curve:0};
};

test('a controlled longer iron is measurably more accurate on the same carry target',async()=>{
 const full=aim('iron-7'),controlled={...full,club:club('iron-6')};
 const a=simulate({...full,seed:863}),b=simulate({...controlled,seed:863});
 assert(b.dispersion.lateral<a.dispersion.lateral*.85);
 assert(b.dispersion.longitudinal<a.dispersion.longitudinal*.85);
 const fullChance=await forecastShot(full);
 const controlledChance=await forecastShot(controlled);
 assert.equal(fullChance.tolerance,controlledChance.tolerance);
 assert(controlledChance.chance>=fullChance.chance+5);
});

test('pressing to the limit worsens normalized miss while high Control still helps',()=>{
 const full=aim('iron-7'),controlled=aim('iron-7',.8);
 const fullWidth=simulate(full).dispersion.lateral, controlledWidth=simulate(controlled).dispersion.lateral;
 assert(controlledWidth/.8<fullWidth);
 assert(simulate({...full,skills:{...skills,control:200}}).dispersion.lateral<fullWidth*.5);
 assert.equal(maxCarry(full.from,full.club,skills,weather),previousRange(full.from,full.club,skills,weather));
 const nominal=simulate(full),previous=before(full);
 // Club effort remains a scatter feature. The separately calibrated turf
 // can change the run, but not the trajectory through first contact.
 const toContact=s=>s.frames.slice(0,s.frames.findIndex(f=>f.phase==='contact')+1);
 assert.deepEqual(nominal.landing,previous.landing);
 assert.deepEqual(toContact(nominal),toContact(previous));
});

test('nominal putt dispersion and ball movement are unchanged',()=>{
 const spec={...aim('putter'),from:[pin[0],pin[1]-3],target:pin,seed:0};
 assert.deepEqual(simulate(spec),before(spec));
});
