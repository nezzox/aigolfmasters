import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_CATALOG} from '../course-registry.mjs';
import {courseFinish,shoreWaterline} from '../course-finish.mjs';

test('every course has a named finish and both approved looks are protected',()=>{
 const palette=COURSE_CATALOG.map(({id})=>courseFinish(id,1));
 assert.equal(palette.length,36);
 assert.equal(courseFinish('sakura-valley',1).family,'sakura');
 assert.equal(courseFinish('skyfoundry-championship',1).family,'hangar');
 assert.equal(courseFinish('north-pole-open',1).family,'polar');
 assert.equal(courseFinish('copper-spires',1).family,'canyon');
 assert.equal(courseFinish('ashfall-county',1).family,'ashfall');
 assert.equal(courseFinish('stormglass-abbey',1).family,'stormglass');
 assert.ok(new Set(palette.map(x=>x.family)).size>=5);
 assert.equal(courseFinish('augusta-national',12).reference,true);
 assert.equal(courseFinish('pebble-beach',7).reference,true);
 assert.ok(palette.every(x=>Number.isFinite(x.sky)&&Number.isFinite(x.mow)&&x.mow>0));
});
test('shoreline lifts only near the inspected bank and remains below the driest lip',()=>{
 const shape={level:-8,outline:[[-5,-5],[-5,5],[5,5],[5,-5]],holes:[],within:(x,z)=>Math.abs(x)<5&&Math.abs(z)<5};
 const lifted=shoreWaterline(shape,[0,0],()=>-5);
 assert(lifted);
 assert.ok(lifted(0,0)>-8&&lifted(0,0)<-5);
 assert.equal(lifted(100,0),-8);
 assert.equal(shoreWaterline(shape,[0,0],()=>-8.1),null);
 assert.equal(shoreWaterline(shape,[200,200],()=>-3),null);
});
