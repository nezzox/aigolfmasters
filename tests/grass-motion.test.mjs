import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrassMotion,coverDetail,coverAltitude,coverBirth} from '../grass-motion.mjs';

const snapshot=v=>({x:v.windX,z:v.windZ,time:v.time,phase:[...v.phase]});
const chord=(a,b)=>Math.hypot(Math.cos(a)-Math.cos(b),Math.sin(a)-Math.sin(b));

test('weather snapshots do not reset grass phase, regardless of tab age',()=>{
 const A=createGrassMotion(),B=createGrassMotion();
 const frames=[0,17,34,51,68,85,102,119,136,153];
 const old=12*3_600_000;
 let last;
 for(let i=0;i<frames.length;i++){
  const t=frames[i], wind=i>=4?[8,-3]:[3,4];
  const a=snapshot(A(t,...wind)), b=snapshot(B(old+t,...wind));
  assert.deepEqual(a,b);
  if(last){
   a.phase.forEach((v,j)=>assert.ok(chord(v,last.phase[j])<.10));
   if(i===4){
    assert.ok(a.x>3&&a.x<3.19);
    assert.ok(a.z<4&&a.z>3.74);
   }
  }
  last=a;
 }
 for(let i=0;i<160;i++)A(170+i*17,8,-3);
 const a=A(2907,8,-3);
 assert.ok(Math.hypot(a.windX-8,a.windZ+3)<.03,'plant direction eventually follows wind');
});

test('each independently wrapped plant harmonic stays continuous across many loops',()=>{
 const step=createGrassMotion(),wraps=[0,0,0,0];
 let previous;
 for(let j=0;j<620;j++){
   const p=snapshot(step(j*17,9,1));
   for(const [i,v] of p.phase.entries()){
     assert.ok(v>=0&&v<2*Math.PI+2e-6);
     if(!previous)continue;
     wraps[i]+=Number(v<previous.phase[i]);
     assert.ok(chord(v,previous.phase[i])<.12);
   }
   previous=p;
 }
 assert.ok(wraps.every(n=>n>1));
});

test('suspending or redrawing a frame never teleports grass to an unrelated phase',()=>{
 const motion=createGrassMotion();
 motion(1000,3,-2);
 const a=snapshot(motion(1030,3,-2));
 assert.deepEqual(snapshot(motion(1030,-8,4)),a);
 assert.deepEqual(snapshot(motion(1010,-8,4)),a);
 const b=snapshot(motion(180_030,-8,4));
 assert.ok(Math.abs((b.time-a.time)-.115)<1e-12);
 b.phase.forEach((v,i)=>assert.ok(chord(v,a.phase[i])<.55));
});

test('rough height, detail and spawned tiles taper smoothly into blank geometry',()=>{
 assert.equal(coverDetail(12),1);
 assert.equal(coverDetail(34),0);
 assert.ok(Math.abs(coverDetail(24.004)-coverDetail(23.996))<.002);
 assert.ok(coverDetail(33.999)<1e-6);
 for(const [survey,near,far] of [[true,20,27],[false,30,42]]){
  assert.equal(coverAltitude(near,survey),1);
  assert.equal(coverAltitude(far,survey),0);
  assert.ok(coverAltitude(far-.001,survey)<1e-6);
 }
 assert.equal(coverBirth(0),0);
 assert.equal(coverBirth(.29),1);
 assert.ok(coverBirth(.001)<1e-4);
});
