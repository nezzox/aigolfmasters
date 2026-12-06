import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fetchSurveyCourse} from '../course-registry.mjs';

test('Royal Melbourne West hole six tees off inside the mapped pad, with both markers on it',async()=>{
 const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
 const course=await fetchSurveyCourse('royal-melbourne-west',{fetchFile});
 const h=course.holes[5];
 assert(Math.hypot(h.tee[0]+3.798643895,h.tee[1]-7.853583307)<1e-6);
 assert.deepEqual(h.route[0],h.tee);
 for(const offset of [-1.72,0,1.72])assert.equal(h.mappedAt(h.tee[0]+offset,h.tee[1]),'tee');
 assert.equal(h.modeledTee,false);
 assert.equal(h.length,375);
 assert.deepEqual(h.worldAt(0,10),[1206,259.4]);
 for(const x of course.holes.filter(x=>x.number!==6))assert.deepEqual(x.tee,[0,10]);
});
