import test from 'node:test';
import assert from 'node:assert/strict';
import {createLanternDistrict,LANTERN_DISTRICT_ID} from '../courses/lantern-district.mjs';

const course=createLanternDistrict({name:'Lantern District',creative:true});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const overlap=(a,b,pad=0)=>Math.abs(a.x-b.x)*2<a.w+b.w+pad*2&&Math.abs(a.z-b.z)*2<a.d+b.d+pad*2;
function inside(p,r,pad=0){
 return Math.abs(p[0]-r.x)<=r.w*.5+pad&&Math.abs(p[1]-r.z)<=r.d*.5+pad;
}
function lineHitsRect(a,b,r,pad=0){
 let u=0,v=1;
 for(const [s,k,c,width] of [[a[0],b[0]-a[0],r.x,r.w],[a[1],b[1]-a[1],r.z,r.d]]){
  const lo=c-width*.5-pad,hi=c+width*.5+pad;
  if(Math.abs(k)<1e-10){if(s<lo||s>hi)return false;continue;}
  const t0=(lo-s)/k,t1=(hi-s)/k;
  u=Math.max(u,Math.min(t0,t1));v=Math.min(v,Math.max(t0,t1));
  if(u>v)return false;
 }
 return true;
}
test('Lantern District has 18 distinct holes, realistic distances, six neighborhoods and playable greens',()=>{
 const holes=course.holes;
 assert.equal(course.id,LANTERN_DISTRICT_ID);assert.equal(holes.length,18);
 assert.equal(holes.reduce((a,h)=>a+h.par,0),72);
 assert.equal(new Set(holes.map(h=>h.name)).size,18);
 assert.equal(new Set(holes.map(h=>h.district)).size,6);
 assert.equal(holes.filter(h=>h.par===3).length,4);
 assert.equal(holes.filter(h=>h.par===5).length,4);
 const length=holes.reduce((a,h)=>a+h.length,0);
 assert(length>=6100&&length<=7200,length);
 for(const h of holes){
  assert.equal(h.theme,'lantern-city'); assert.equal(h.route.length,29);
  assert.deepEqual(h.route[0],h.tee);assert.deepEqual(h.route.at(-1),h.pin);
  const title=h.number+' '+h.name;
  assert.equal(h.surface(...h.tee),'tee',title);assert.equal(h.surface(...h.pin),'green',title);
  for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1],[.71,.71],[-.71,.71]]) {
    assert.equal(h.surface(h.tee[0]+x*2.7,h.tee[1]+z*2.7),'tee',title);
    assert.equal(h.surface(h.pin[0]+x*5,h.pin[1]+z*5),'green',title);
    assert(Math.abs(h.height(h.pin[0]+x*5,h.pin[1]+z*5)-h.height(...h.pin))<=.16,title);
  }
  for(const [j,p] of h.route.entries()) {
   assert(h.surface(...p)!=='out',title);
   if(j===0)continue;
   const q=h.route[j-1];assert(p[1]>q[1],title);
   assert(Math.abs(h.height(...p)-h.height(...q))/dist(p,q)<.13,title);
  }
 }
});
test('all longer holes force a route around real city blocks; par threes retain an open direct lane',()=>{
 for(const h of course.holes){
  const title=h.number+' '+h.name;
  const blockers=h.cityBlocks.filter(b=>b.role==='obstacle');
  if(h.par===3){assert.equal(blockers.length,0,title);assert(h.cityBlocks.every(b=>!lineHitsRect(h.tee,h.pin,b,1)),title);}
  else{
   assert(blockers.length>=1,title);
   assert(blockers.some(b=>lineHitsRect(h.tee,h.pin,b,-3)),title);
   assert(blockers.every(b=>b.height>=48),title);
   const bypass=h.route.find((p,j)=>j>3&&j<16&&dist(h.tee,p)>85&&dist(h.tee,p)<190&&
    h.surface(...p)==='fairway'&&h.cityBlocks.every(b=>!lineHitsRect(h.tee,p,b,2)));
   assert(bypass,title+' must have a reachable, obstacle-free layup');
  }
  for(const b of h.cityBlocks)for(let i=1;i<h.route.length;i++){
   assert(!lineHitsRect(h.route[i-1],h.route[i],b,5),title+' clear route margin');
  }
 }
});
test('the entire ground footprint of every road, building and prop is off playable ground and seated',()=>{
 let checked=0;
 for(const h of course.holes){
  const all=[...h.cityBlocks,...h.cityRoads,...h.cityProps];
  assert.equal(new Set(all.map(a=>a.id)).size,all.length);
  assert(h.cityBlocks.length>=9&&h.cityRoads.length>=5,h.name);
  assert(h.cityProps.filter(a=>a.kind==='lamp').length>=8,h.name);
  assert(h.cityProps.some(a=>a.kind==='car'||a.kind==='van'),h.name);
  for(const [i,b] of h.cityBlocks.entries()){
   assert(b.height>=12&&b.height<110,h.name);
   assert(h.cityBlocks.slice(i+1).every(a=>!overlap(a,b,1.8)),h.name);
   assert(h.cityRoads.every(a=>!overlap(a,b,.3)),h.name);
  }
  for(const [i,p] of h.cityProps.entries()){
   assert(h.cityBlocks.every(a=>!overlap(a,p,.2)),h.name);
   assert(h.cityProps.slice(i+1).every(a=>!overlap(a,p,.5)),h.name);
   if(p.kind==='car'||p.kind==='van'){
    assert(h.cityRoads.some(a=>inside([p.x,p.z],a)),h.name+' parked vehicle off road');
   }else assert(h.cityRoads.every(a=>!overlap(a,p,.3)),h.name+' street furniture in traffic lane');
  }
  for(const p of all){
   const X=Math.max(2,Math.ceil(p.w)),Z=Math.max(2,Math.ceil(p.d));
   for(let x=0;x<=X;x++)for(let z=0;z<=Z;z++){
    const tx=p.x+p.w*(x/X-.5),tz=p.z+p.d*(z/Z-.5);
    assert.equal(h.surface(tx,tz),'out',h.name+' '+p.id);
    assert(Math.abs(h.height(tx,tz)-p.y)<1e-8,h.name+' '+p.id+' footing');
    checked++;
   }
  }
 }
 assert(checked>=300000,checked);
});
