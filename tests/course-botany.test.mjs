import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {COURSE_CATALOG,OLD_COURSE_ID,loadCourse,selectHole,surface,tee,pin,height,currentHole} from '../course.mjs';
import {courseBotany,decorationLie} from '../course-botany.mjs';
import {roughTile,roughTileSize} from '../world-art.mjs';

const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
const habitat=lie=>lie==='rough'||lie==='heavy';
function speciesOf(data){
 const kinds=new Set();
 for(let i=5;i<data.length;i+=6)kinds.add(Math.floor(data[i]));
 return [...kinds].sort((a,b)=>a-b);
}

test('native cover mixes predictable sculptures and grass in the same instance budget, not on short turf',()=>{
 const desert=courseBotany('emirates-majlis'),park=courseBotany('wentworth-west'),links=courseBotany(OLD_COURSE_ID);
 const density=36,lie=(x,z)=>x<2||z>10?'fairway':x>9?'green':'heavy',ground=(x,z)=>.075*x+Math.cos(z);
 const build=botany=>roughTile(0,0,lie,ground,density,botany);
 const p=build(park),d=build(desert),l=build(links),old=build(null);
 for(const data of [p,d,l]){
  assert.deepEqual(speciesOf(data),[0,1,2,3]);
  assert.ok(data.length<=density*density*6);
  assert.ok(data.length<=old.length*1.10);
  for(let i=0;i<data.length;i+=6){
   const [x,y,z,stem,seed,species]=data.subarray(i,i+6);
   assert.ok(habitat(lie(x,z)));
   assert.ok(Math.abs(y-ground(x,z)+.009)<.00001);
   assert.ok(stem>0&&stem<1&&seed>=0&&seed<1&&species>=0&&species<4);
   const clearance=species>=1?.45:.22;
   for(const [dx,dz] of [[-clearance,0],[clearance,0],[0,-clearance],[0,clearance]])
     assert.ok(habitat(lie(x+dx,z+dz)));
  }
 }
 assert.notDeepEqual(d,p);
 assert.notDeepEqual(p,l);
 assert.deepEqual(build(desert),d);
 const rockCount=data=>[...data].filter((v,i)=>i%6===5&&Math.floor(v)===3).length;
 assert(rockCount(d)>rockCount(p)*2);
});

test('desert debris is a render-only sparse field that does not cross playable turf',()=>{
 const desert=courseBotany('emirates-majlis'),park=courseBotany('wentworth-west');
 for(const lie of ['water','green','tee','fairway','sand','out'])assert.equal(decorationLie(lie,null,true),lie);
 assert.equal(decorationLie('rough','rough',true),'rough');
 assert.equal(decorationLie('heavy','bare_rock',true),'desert');
 assert.equal(decorationLie('rough',null,false),'rough');
 const d=roughTile(0,0,(x,z)=>x<2||z>10?'fairway':'desert',()=>1,35,desert);
 const p=roughTile(0,0,(x,z)=>x<2||z>10?'fairway':'rough',()=>1,35,park);
 assert.deepEqual(speciesOf(d),[2,3]);
 assert.ok(d.length<p.length*.35);
 for(let i=0;i<d.length;i+=6)assert.ok(d[i]>2.61&&d[i+2]<9.39);
});

test('all courses and holes all accept deterministic capped habitat tiles without changing lies or grades',async()=>{
 const entries=COURSE_CATALOG.filter(c=>c.status==='published');
 assert.equal(entries.length,23);
 let checked=0,nonempty=0;const biomes=new Set();
 try{
  for(const entry of entries){
   const course=await loadCourse(entry.id,{fetchFile});
   const profile=courseBotany(entry.id);
   assert.ok(profile);biomes.add(profile);
   for(const hole of course.holes){
    selectHole(hole.number,entry.id);
    const snapshot=[height(...tee),height(...pin),surface(...tee),surface(...pin)];
    const centre=[tee[0]+(pin[0]-tee[0])*.42,tee[1]+(pin[1]-tee[1])*.42];
    const tiles=[tee,pin,centre].map(([x,z])=>[Math.floor(x/roughTileSize),Math.floor(z/roughTileSize)]);
    let counts=0;
    for(const [i,j] of tiles){
      const arid=entry.id==='emirates-majlis'||entry.id==='abu-dhabi-national';
      const decorate=arid?(x,z)=>decorationLie(surface(x,z),currentHole.mappedAt(x,z),true):surface;
      const cover=roughTile(i,j,decorate,height,10,profile,1,true);
      assert.ok(cover.length%6===0&&cover.length<=600);
      assert.ok(cover.every(Number.isFinite));
      for(let k=0;k<cover.length;k+=6){
        const lie=surface(cover[k],cover[k+2]),kind=Math.floor(cover[k+5]);
        assert.ok(habitat(lie));
        if(kind===7)assert.equal(lie,'heavy');
        if(kind===8)assert.equal(lie,'rough');
      }
      counts+=cover.length;
    }
    if(counts)nonempty++;
    assert.deepEqual([height(...tee),height(...pin),surface(...tee),surface(...pin)],snapshot);
    assert.equal(currentHole.courseId,entry.id);
    checked++;
   }
  }
  assert.equal(checked,entries.reduce((sum,c)=>sum+c.holeCount,0));
  assert.equal(biomes.size,13);
  assert.ok(nonempty>270);
 }finally{selectHole(1,OLD_COURSE_ID);}
});
