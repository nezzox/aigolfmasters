import test from 'node:test';
import assert from 'node:assert/strict';
import {height,surface,selectHole} from '../course.mjs';
import {buildWorld,MAT} from '../world-art.mjs';

function build(){
 const tri=(out,c,mat,...points)=>points.forEach(p=>out.push(...p,...c,mat));
 const quad=(out,c,mat,a,b,d,e)=>{tri(out,c,mat,a,b,d);tri(out,c,mat,a,d,e);};
 const at=(x,z)=>[x,height(x,z),z];
 return buildWorld({tri,quad,box(){},bar(){},at,fringe:at});
}

test('static scenery contains no decoy flag on the Dyke double green',()=>{
 selectHole(2);
 try{
  const {built}=build();
  assert(!built.some((value,i)=>i%7===6&&value===MAT.flag));
  assert.equal(surface(-23,427),'green'); // shared putting surface stays intact
 }finally{selectHole(1);}
});

test('both greens exclude coarse grass blades; short and tall lies still have geometry',()=>{
 for(const num of [1,2]){
  selectHole(num);
  try{
   const {foliage}=build(),max=new Map();
   for(let i=0;i<foliage.length;i+=21){
    if(foliage[i+6]!==MAT.grassBlade)continue;
    const points=[0,7,14].map(j=>foliage.slice(i+j,i+j+3));
    const base=points.reduce((a,b)=>a[1]<=b[1]?a:b);
    const lie=surface(base[0],base[2]);
    assert.notEqual(lie,'green','rough vegetation drawn onto the green');
    const rise=Math.max(...points.map(p=>p[1]))-base[1];
    const [x,,z]=base;
    if([[x-.5,z],[x+.5,z],[x,z-.5],[x,z+.5]].some(p=>surface(...p)!==lie))continue;
    if(!max.has(lie)||rise>max.get(lie))max.set(lie,rise);
   }
   assert(max.get('fairway')>.015);
   assert(max.get('rough')>max.get('fairway')*2);
  }finally{selectHole(1);}
 }
});

test('matte body paint has its own material, not the sand mark or turf shader',async()=>{
 const {SAND_TRACE_MATERIAL}=await import('../sand-traces.mjs');
 assert.equal(new Set(Object.values(MAT)).size,Object.keys(MAT).length);
 assert.ok(!Object.values(MAT).includes(SAND_TRACE_MATERIAL));
 assert.notEqual(MAT.robotMatte,SAND_TRACE_MATERIAL);
});

test('preview grass follows the original rough and heavy rough without changing other cover',async()=>{
 const {roughTile}=await import('../world-art.mjs');
 const lie=(x,z)=>z<1?'green':x<3?'fairway':x>5?'heavy':'rough';
 const terrain=(x,z)=>.13*x+.2*z;
 const botany={herb:.18,seed:.14,stone:.14};
 const original=roughTile(0,0,lie,terrain,25,botany,4);
 const styled=roughTile(0,0,lie,terrain,25,botany,4,true);
 assert.equal(styled.length,original.length);
 let hits=0,rough=0,rocks=0,oldHeight=0,newHeight=0;
 let roughHeight=0,heavyHeight=0,roughCanopy=0,heavyCanopy=0,understory=0;
 for(let k=0;k<original.length;k+=6){
   assert.deepEqual(styled.slice(k,k+3),original.slice(k,k+3));
   const type=Math.floor(styled[k+5]),oldType=Math.floor(original[k+5]);
   if(type===7){
     assert.equal(lie(styled[k],styled[k+2]),'heavy');
     assert.ok(oldType<=2);
     assert.ok(styled[k+3]>.14);
     if(oldType===0){oldHeight+=original[k+3];newHeight+=styled[k+3];}
     if(styled[k+4]<1){heavyHeight+=styled[k+3];heavyCanopy++;}
     hits++;
   }else if(type===8){
     const x=styled[k],z=styled[k+2];
     assert.equal(lie(x,z),'rough');
     assert.ok([[.32,0],[-.32,0],[0,.32],[0,-.32]].every(([dx,dz])=>lie(x+dx,z+dz)==='rough'));
     assert.ok(oldType<=2);
     assert.ok(styled[k+3]>=.12&&styled[k+3]<.75);
     if(styled[k+4]<1){roughHeight+=styled[k+3];roughCanopy++;}
     if(styled[k+4]>=1&&original[k+3]<.12)understory++;
     assert.equal(styled[k+4],original[k+4]);
     rough++;
   }else{
     assert.deepEqual(styled.slice(k,k+6),original.slice(k,k+6));
     if(oldType===3)rocks++;
   }
 }
 assert.ok(hits>100&&rough>50&&rocks>0);
 assert.ok(newHeight>oldHeight*1.35);
 assert.ok(understory>35,'the shorter strands fill gaps in ordinary rough');
 assert.ok(roughHeight/roughCanopy<heavyHeight/heavyCanopy*.8,'ordinary rough stays shorter');
 for(const unchanged of ['green','fairway','water','sand','desert']){
   const classify=()=>unchanged;
   assert.deepEqual(roughTile(-1,0,classify,terrain,13,botany,4,true),roughTile(-1,0,classify,terrain,13,botany,4));
 }
});
