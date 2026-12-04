import test from 'node:test';
import assert from 'node:assert/strict';
import {FLAG_COLUMNS,FLAG_ROWS,flagCloth,makeFlagClothMesh,stepFlagWind,flagApproachTime,flagLiftProgress} from '../flag-cloth.mjs';

const origin={x:7,y:2.1,z:-15};
const mesh=(amount,direction,phase)=>flagCloth({...origin,amount,direction,phase});
const stride=FLAG_ROWS+1,at=(a,i,j)=>Array.from(a.slice((i*stride+j)*3,(i*stride+j)*3+3));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('seam stays pinned while the cloth sags and twists',()=>{
 for(const amount of [0,.5,1])for(const direction of [0,Math.PI])for(const phase of [0,.9,2,4.7]){
  const {points,normals}=mesh(amount,direction,phase);
  for(let j=0;j<=FLAG_ROWS;j++)assert(distance(at(points,0,j),[origin.x,origin.y-.43*j/FLAG_ROWS,origin.z])<2e-6);
  let length=0;
  for(let i=1;i<=FLAG_COLUMNS;i++)length+=distance(at(points,i,0),at(points,i-1,0));
  assert(Math.abs(length-.85)<2e-6);
  for(let k=0;k<normals.length;k+=3)assert(Math.abs(Math.hypot(...normals.slice(k,k+3))-1)<1e-6);
 }
 assert(at(mesh(0,0,1).points,FLAG_COLUMNS,0)[1]<at(mesh(1,0,1).points,FLAG_COLUMNS,0)[1]-.20);
 const a=mesh(.8,0,1),b=mesh(.8,0,1.8);
 assert(distance(at(a.points,FLAG_COLUMNS,FLAG_ROWS),at(b.points,FLAG_COLUMNS,FLAG_ROWS))>.04);
});
test('gusts change smoothly and wind direction crosses the wrap by the short route',()=>{
 const s={};
 stepFlagWind(s,-7,.03,10000);
 stepFlagWind(s,-7,-.03,10016);
 assert(Math.abs(Math.abs(s.direction)-Math.PI)<.005);
 const phase=s.phase,magnitude=s.amount,heading=s.direction;
 stepFlagWind(s,23,0,10032);
 assert(Math.abs(s.direction-heading)<.15);
 assert(Math.abs(s.amount-magnitude)<.03);
 assert(s.phase-phase<.11);
 const a=mesh(.72,.5,0),b=mesh(.72,.5,Math.PI*2);
 assert(distance(at(a.points,FLAG_COLUMNS,FLAG_ROWS),at(b.points,FLAG_COLUMNS,FLAG_ROWS))<1e-6);
});
test('the drawn cloth reuses a complete mesh with matching shared-edge lighting',()=>{
 const m=makeFlagClothMesh(10),p=m.pos,n=m.normal;
 m.update({...origin,amount:.5,direction:.3,phase:1},[1,.9,.8]);
 assert.equal(m.pos.length,FLAG_COLUMNS*FLAG_ROWS*6*7);
 assert.deepEqual(p.slice(0,3),p.slice(21,24));
 assert.deepEqual(n.slice(0,3),n.slice(12,15));
 for(let k=6;k<p.length;k+=7)assert.equal(p[k],10);
 m.update({...origin,amount:.5,direction:.3,phase:3},[1,.9,.8]);
 assert.equal(m.pos,p);assert.equal(m.normal,n);
});

test('the flag clears the cup before a fast ball reaches it between replay frames',()=>{
 const path=[{x:-3,z:.35,y:6.04,time:24},{x:3,z:.35,y:6.04,time:36}];
 const t=flagApproachTime(path,[0,0],6);
 assert.ok(t>28&&t<29);
 assert.equal(flagLiftProgress(t-13,t,13),0);
 assert.equal(flagLiftProgress(t-6.5,t,13),.5);
 assert.equal(flagLiftProgress(t,t,13),1);
 assert.equal(flagLiftProgress(t+15,t,13),1);
 assert.equal(flagLiftProgress(-1,0,13)>.97,true,'a tap-in can lift the flag before contact');
});

test('far misses and high flyovers leave the flag alone; a low drop lifts it',()=>{
 const cup=[3,8];
 const a={x:2,z:9,y:0,time:0},b={x:4,z:9,y:0,time:12};
 assert.equal(flagApproachTime([a,b],cup,0),Infinity);
 const c={...a,z:8,y:4},d={...b,z:8,y:4};
 assert.equal(flagApproachTime([c,d],cup,0),Infinity);
 assert.equal(flagLiftProgress(20,Infinity,13),0);
 const start={x:3,z:8,y:1,time:40},end={x:3,z:8,y:0,time:50};
 assert.equal(flagApproachTime([start,end],cup,0),46);
});
