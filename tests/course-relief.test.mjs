import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReferenceHeight,verifyReliefProfile} from '../course-relief.mjs';
const grade=[{t:0,y:0},{t:.5,y:7},{t:1,y:-3}];
test('reference slopes anchor at the tee, carry the crest around the dogleg, and blend into surrounding terrain',()=>{
 const y=makeReferenceHeight([[0,0],[0,30],[0,30],[30,30]],grade,{base:()=>2});
 assert.equal(y(0,0),0);
 assert.equal(y(0,30),7);
 assert.equal(y(30,30),-3);
 assert.equal(y(-500,30),2);
 assert(y(0,14)>2&&y(0,14)<5);
 assert(Math.abs(y(-.001,30)-y(.001,30))<1e-4);
});
test('reference profiles preserve provenance and reject non-monotone chainage or fake surveyed status',()=>{
 const url='https://example.test/course',holes=Array.from({length:18},(_,i)=>({number:i+1,grade,confidence:'medium',notes:'Modeled crest',evidence:[url]}));
 const p={id:'fixture',status:'modeled',sources:[{url,title:'Course guide'}],holes};
 assert.equal(verifyReliefProfile(p,'fixture'),p);
 assert.throws(()=>verifyReliefProfile({...p,status:'surveyed'},'fixture'));
 assert.throws(()=>verifyReliefProfile({...p,holes:holes.map((h,i)=>i===4?{...h,grade:[{t:0,y:0},{t:.8,y:2},{t:.5,y:1},{t:1,y:0}]}:h)},'fixture'));
 assert.throws(()=>verifyReliefProfile({...p,holes:holes.map((h,i)=>i===4?{...h,evidence:['https://unlisted.test/']}:h)},'fixture'));
});
