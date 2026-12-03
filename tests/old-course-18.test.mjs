import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extraHoles} from '../old-course-holes.mjs';
import {selectHole} from '../course.mjs';
import {simulate,clubs,maxCarry} from '../golf.mjs';

test('the 150th Open scorecard has all 16 remaining original holes',()=>{
 assert.deepEqual(extraHoles.map(h=>h.number),Array.from({length:16},(_,i)=>i+3));
 assert.equal(extraHoles.reduce((p,h)=>p+h.par,0)+8,72);
 assert.deepEqual(extraHoles.filter(h=>h.par===3).map(h=>h.number),[8,11]);
 assert.deepEqual(extraHoles.filter(h=>h.par===5).map(h=>h.number),[5,14]);
 assert.deepEqual(extraHoles.map(h=>h.length),[364,439,521,379,339,171,322,353,159,321,425,561,416,382,453,326]);
});
test('all greens, tee boxes and mapped hazards have finite playable geometry',()=>{
 for(const h of extraHoles){
  const msg=h.number+' '+h.name;
  assert.equal(h.surface(...h.tee),'tee',msg);assert.equal(h.surface(...h.pin),'green',msg);
  if(h.sharedPin)assert.equal(h.surface(...h.sharedPin),'green',msg+' shared cup');
  assert(h.bearing>=0&&h.bearing<360,msg);
  assert(h.height(...h.tee)>-12&&h.height(...h.tee)<20,msg);
  assert(h.height(...h.pin)>-12&&h.height(...h.pin)<20,msg);
  for(const [x,z] of [[.6,0],[-.6,0],[0,.6],[0,-.6]]) {
   const p=[h.pin[0]+x,h.pin[1]+z];
   assert.equal(h.surface(...p),'green',msg+' cup collar');
   assert(Math.abs(h.height(...p)-h.height(...h.pin))<.055,msg+' near-cup slope');
  }
  for(const [x,z] of h.bunkers)assert.equal(h.surface(x,z),'sand',msg+' sand '+x+' '+z);
  for (let z=36;z<h.pin[1]-30;z+=26)assert(Number.isFinite(h.height(h.fairway(z),z)),msg);
 }
});
test('the closing holes include real named obstacles and opening streams',()=>{
 const long=extraHoles.find(h=>h.number===14),road=extraHoles.find(h=>h.number===17),home=extraHoles.find(h=>h.number===18);
 const hell=long.landmarks.find(([s])=>s==='Hell Bunker').slice(1);
 assert.equal(long.surface(...hell),'sand');
 assert.equal(road.surface(...road.landmarks.find(([s])=>s==='Road Hole Bunker').slice(1)),'sand');
 assert.equal(road.surface(0,road.road[0]),'gravel');
 assert.equal(home.surface(0,home.water[0]),'water');
 assert.equal(home.bunkers.length,0);
 assert(home.height(-13,home.pin[1]-16)<home.height(...home.pin)-.8);
});

test('every added hole has viable starter tee shots and reliable near-cup physics',()=>{
 const skills={power:13,control:13,curve:12,spin:12},weather={side:0,tail:0,wet:0};
 try{
  for(const h of extraHoles){
   selectHole(h.number);
   const options={skills,weather,spin:0,curve:0};
   const z=Math.min(h.pin[1]-23,10+maxCarry(h.tee,clubs[0],skills,weather)*.84);
   const target=[h.fairway(z),z];
   for(let seed=1;seed<=12;seed++){
    const teeShot=simulate({...options,from:h.tee,target,club:clubs[0],seed});
    assert.equal(teeShot.result,'stopped',h.name+' tee shot');
    assert(teeShot.end[1]>h.tee[1]+85,h.name+' drive advances');
    for(const [x,z] of [[-.27,0],[.27,0],[0,.27],[0,-.27]]){
     const from=[h.pin[0]+x,h.pin[1]+z];
     const putt=simulate({...options,from,target:h.pin,club:clubs[4],seed});
     assert.equal(putt.result,'holed',h.name+' tap-in');
    }
   }
  }
 }finally{selectHole(1);}
});
