import test from 'node:test';
import assert from 'node:assert/strict';
import {shortTurfTile,SHORT_BLADES,SHORT_GRID,SHORT_TILE,SHORT_SINK} from '../short-turf.mjs';
import {roughTile} from '../world-art.mjs';

test('fairway has stable uniform short blades and green is half as high',()=>{
 const fair=shortTurfTile(0,0,()=> 'fairway',()=>2);
 const green=shortTurfTile(0,0,()=> 'green',()=>2);
 assert.equal(fair.length/6,SHORT_GRID**2);
 assert(fair.length/6*SHORT_BLADES/SHORT_TILE**2>=670);
 assert.deepEqual(fair,shortTurfTile(0,0,()=> 'fairway',()=>2));
 for(let k=0;k<fair.length;k+=6){
  assert.equal(fair[k],green[k]);assert.equal(fair[k+2],green[k+2]);
  assert(Math.abs(fair[k+1]-(2-SHORT_SINK))<1e-6);
  assert(fair[k+3]<=.035&&green[k+3]<=.018);
  assert.equal(fair[k+3]*.5,green[k+3]);
 }
});
test('short grass stays within the lie and does not cross a bunker lip or taller fringe',()=>{
 const lie=(x,z)=>z<1?'rough':x<1.6?'fairway':x>2.2?'green':'sand';
 const a=shortTurfTile(0,0,lie);
 assert(a.length>0&&a.length<SHORT_GRID**2*6);
 for(let i=0;i<a.length;i+=6){
  const [x,,z,,,type]=a.subarray(i,i+6);
  assert.equal(lie(x,z),type<5?'fairway':'green');
  for(const [u,v] of [[-.063,0],[.063,0],[0,-.063],[0,.063]])assert.equal(lie(x+u,z+v),lie(x,z));
 }
});
test('extra rough coverage is lower and leaves the existing seed pattern unchanged',()=>{
 const three=roughTile(0,0,()=> 'heavy',()=>0,30,null,3);
 const four=roughTile(0,0,()=> 'heavy',()=>0,30,null,4);
 assert.deepEqual(four.subarray(0,three.length),three);
 assert(four.length>three.length*1.22);
 for(let k=three.length;k<four.length;k+=6)assert(four[k+3]<.157&&four[k+5]<1);
});
