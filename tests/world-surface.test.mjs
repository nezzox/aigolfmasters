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
