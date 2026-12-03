import test from 'node:test';
import assert from 'node:assert/strict';
import {makeResolutionController} from '../render-resolution.mjs';

test('sharp render starts unscaled at widescreen native resolutions',()=>{
 const size=makeResolutionController();
 assert.deepEqual(size(3440,1440,1,1,'plan'),[3440,1440]);
 assert.deepEqual(size(5120,1440,1,2,'plan'),[5120,1440]);
 assert.deepEqual(size(1920,1080,1.5,3,'plan'),[2880,1620]);
 const large=size(7680,4320,2,4,'plan');
 assert(large[0]*large[1]<=7_450_000);
 assert(Math.abs(large[0]/large[1]-16/9)<.002);
});
test('resolution changes only with sustained motion; recovers without resize thrash',()=>{
 const size=makeResolutionController();
 for(let i=0;i<60;i++)assert.deepEqual(size(1920,1080,1,i*40,'plan'),[1920,1080]);
 let result;
 for(let i=0;i<30;i++)result=size(1920,1080,1,2400+i*43,'swing');
 assert.equal(result[0],1536);
 const afterTab=size(1920,1080,1,12000,'swing');
 assert.deepEqual(afterTab,result);
 for(let i=1;i<=261;i++)result=size(1920,1080,1,12000+i*16.67,'swing');
 assert.deepEqual(result,[1920,1080]);
});
