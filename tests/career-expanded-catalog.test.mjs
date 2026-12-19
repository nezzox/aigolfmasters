import test from 'node:test';
import assert from 'node:assert/strict';
import {careerFile,readCareerFile} from '../career-file.mjs';
import {COURSE_CATALOG} from '../course-registry.mjs';

test('a career can resume checkpoints for every published course',async()=>{
 const entries=COURSE_CATALOG.filter(c=>c.status==='published');
 assert.ok(entries.length>20);
 const load=id=>({id,holes:Array.from({length:18},(_,i)=>({number:i+1,par:4,tee:[0,0],bounds:[-100,100,-100,100]}))});
 const rounds=Object.fromEntries(entries.map(({id})=>[id,{courseId:id,number:1,ball:[0,0],count:0,results:[],length:6,season:1,elapsed:0}]));
 const golfer={skills:{power:13,control:13,curve:12,spin:12},parts:Array.from({length:4},()=>({model:0,color:'#aabbcc'}))};
 const file=careerFile({golfer,bank:0,introPlayed:true,career:{rounds}});
 assert.deepEqual((await readCareerFile(JSON.stringify(file),load)).rounds,rounds);
});
