import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CEL_TUFT,celTufts} from '../cel-tufts.mjs';

test('cel rough uses upright tapered blades and keeps them off fairway, sand and green',()=>{
 const lie=(x,z)=>Math.abs(x)<4?'fairway':z<0?'sand':z>18?'green':'rough';
 const opts={tee:[0,0],pin:[0,18],lie,height:()=>0};
 const {positions,normals,ranges}=celTufts(opts);
 assert.ok(positions.length>0&&ranges.length>0);
 assert.deepEqual(positions,celTufts(opts).positions);
 let blades=0;
 for(let i=0;i<positions.length;i+=7*9){
   for(let j=0;j<9;j++){
     const [x,y,z,,,,mat]=positions.subarray(i+j*7,i+j*7+7);
     assert.equal(mat,CEL_TUFT);
     assert.equal(lie(x,z),'rough');
     assert.ok(y>=-.041&&y<.56);
   }
   const [x,y,z]=positions.subarray(i+56,i+59);
   const [baseX,baseY,baseZ]=positions.subarray(i,i+3);
   assert.ok(y-baseY>Math.hypot(x-baseX,z-baseZ)*2);
   assert.ok(normals[(i/7+8)*4+3]>.12);
   blades++;
 }
 assert.ok(blades>200&&blades<12000);
});
