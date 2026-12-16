import test from 'node:test';
import assert from 'node:assert/strict';
import {firstCutAt,paintFirstCut} from '../rough-fringe.mjs';
import {roughTile} from '../world-art.mjs';
import {shortTurfTile} from '../short-turf.mjs';
import {SOLID_STONE_MIN,smallRoughStones,makeStoneSweep} from '../rough-stones.mjs';

const lie=(x,z)=>z<.4?'sand':x<1?'fairway':x>3?'heavy':'rough';
test('first cut is on rough side only and uses actual fairway, not tee or green',()=>{
 assert(firstCutAt(lie,1.3,1));
 assert(!firstCutAt(lie,.8,1));assert(!firstCutAt(lie,2.4,1));assert(!firstCutAt(lie,1.3,.3));
 assert(!firstCutAt((x,z)=>x<1?'tee':'rough',1.3,1));
 assert(!firstCutAt((x,z)=>x<1?'green':'rough',1.3,1));
});
test('atlas paint cannot cross fairway or spill into a hazard',()=>{
 const width=24,height=18,bounds=[0,0,4.8,3.6];
 const raw=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)raw[(y*width+x)*4]=lie((x+.5)*.2,(y+.5)*.2)==='fairway'?255:0;
 const mask=paintFirstCut(raw,{width,height,bounds},lie);
 assert(mask[6*width+6]>0);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(mask[y*width+x])assert.equal(lie((x+.5)*.2,(y+.5)*.2),'rough');
});
test('preview replaces tall fringe blades with intermediate lengths and scatters separately tagged small solid stones',()=>{
 const short=shortTurfTile(0,0,lie,()=>0,true,true);
 assert([...short].some((v,i)=>i%6===5&&Math.floor(v)===9));
 for(let k=0;k<short.length;k+=6)if(Math.floor(short[k+5])===9)assert(short[k+3]>.05&&short[k+3]<.12);
 const baseline=roughTile(3,3,()=> 'rough',()=>0,25,null,4,true);
 const preview=roughTile(3,3,()=> 'rough',()=>0,25,null,4,true,true);
 const stones=[...preview].filter((v,i)=>i%6===5&&Math.floor(v)===3);
 assert(stones.length>=1);
 for(let k=0;k<preview.length;k+=6)if(Math.floor(preview[k+5])===3){assert(preview[k+3]<SOLID_STONE_MIN);assert(preview[k+4]>=1);}
 assert.deepEqual(preview,roughTile(3,3,()=> 'rough',()=>0,25,null,4,true,true));
 assert(![...baseline].some((v,i)=>i%6===5&&Math.floor(v)===3));
 const boundary=roughTile(0,0,lie,()=>0,25,null,4,true,true);
 for(let k=0;k<boundary.length;k+=6)if(Math.floor(boundary[k+5])>=7)assert(!firstCutAt(lie,boundary[k],boundary[k+2]));
});

test('the actual small rendered rock matches its sweep, with no contact beside it or above it',()=>{
 const land=()=> 'rough',y=()=>0,tile=3,radius=.02135;
 const rocks=smallRoughStones(tile,tile,land);
 assert(rocks.length>0);
 const rendered=roughTile(tile,tile,land,y,25,null,4,true,true), visual=[];
 for(let k=0;k<rendered.length;k+=6)if(Math.floor(rendered[k+5])===3)
   visual.push([rendered[k],rendered[k+2],rendered[k+3],rendered[k+4]-1]);
 assert.deepEqual(visual,rocks.map(({x,z,size,spin})=>[x,z,size,spin]));
 const {x,z,size,id}=rocks[0],sweep=makeStoneSweep(land,y,0,radius,true);
 const hit=sweep([x-.36,.035,z],[x+.36,.035,z]);
 assert.equal(hit?.id,id);
 assert(hit.normal[0]<0);
 assert.equal(sweep([x-.36,.035,z+size+.10],[x+.36,.035,z+size+.10]),null);
 assert.equal(sweep([x-.36,.24,z],[x+.36,.24,z]),null);
 for(const lie of ['fairway','green','tee','sand','water','desert'])
  assert.deepEqual(smallRoughStones(tile,tile,()=>lie),[]);
});
